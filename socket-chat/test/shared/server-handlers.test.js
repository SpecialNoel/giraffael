// server-handlers.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { Room } from "../../server/models/room-model.js";
import { Membership } from "../../server/models/membership-model.js";
import { User } from "../../server/models/user-model.js";
import { Message } from "../../server/models/message-model.js";
import { DirectConversation } from "../../server/models/direct-conversation-model.js";

import { handleFetchRoomInfo } from "../../server/routes/rooms/handlers/fetch-room-details-handler.js";
import { handleDeleteRoom } from "../../server/routes/rooms/handlers/delete-room-handler.js";
import { handleChat } from "../../server/services/socket/handlers/chat-handler.js";
import { registerExitRoomHandler } from "../../server/services/socket/handlers/room-handler.js";
import { handleFetchPublicUser } from "../../server/routes/users/handlers/fetch-public-user-handler.js";
import { handleGetOrCreateDirectConversation } from "../../server/routes/direct-messages/handlers/get-or-create-direct-conversation-handler.js";
import { handleFetchDirectConversations } from "../../server/routes/direct-messages/handlers/fetch-direct-conversations-handler.js";
import { handleFetchDirectConversationMessages } from "../../server/routes/direct-messages/handlers/fetch-direct-conversation-messages-handler.js";

function makeResponse() {
    return {
        statusCode: null,
        body: null,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };
}

function mockRoomLookup(t) {
    let calls = 0;

    t.mock.method(Room, "findOne", (_filter, projection) => {
        calls += 1;

        if (projection) {
            return Promise.resolve({
                roomCode: "ABCD2345",
                roomName: "Example room",
            });
        }

        return {
            select: () => Promise.resolve({ _id: "room-id" }),
        };
    });

    return () => calls;
}

test("exit-room handler leaves only the current socket room without changing membership", async () => {
    const leaveCalls = [];
    const socket = {
        activeRoomCode: "ABCD2345",
        user: { userId: "alice" },
        async leave(roomCode) {
            leaveCalls.push(roomCode);
        },
    };
    let acknowledgement;

    await registerExitRoomHandler(socket, "ABCD2345", (result) => {
        acknowledgement = result;
    });

    assert.deepEqual(leaveCalls, ["ABCD2345"]);
    assert.equal(socket.activeRoomCode, null);
    assert.deepEqual(acknowledgement, {
        status: "success",
        roomCode: "ABCD2345",
    });
});

test("exit-room handler rejects a room that is not active on the socket", async () => {
    let leaveCalls = 0;
    const socket = {
        activeRoomCode: "ABCD2345",
        user: { userId: "alice" },
        async leave() {
            leaveCalls += 1;
        },
    };
    let acknowledgement;

    await registerExitRoomHandler(socket, "EFGH2345", (result) => {
        acknowledgement = result;
    });

    assert.equal(leaveCalls, 0);
    assert.equal(socket.activeRoomCode, "ABCD2345");
    assert.equal(acknowledgement.status, "error");
});

test("public user lookup returns only the public id and username", async (t) => {
    let query;
    t.mock.method(User, "findOne", (filter) => {
        query = filter;
        return {
            select(fields) {
                assert.equal(fields, "userId username");
                return Promise.resolve({
                    userId: "ABCD2345",
                    username: "Alice",
                    email: "private@example.com",
                });
            },
        };
    });

    const res = makeResponse();
    await handleFetchPublicUser({ params: { userId: " ABCD2345 " } }, res);

    assert.deepEqual(query, { userId: "ABCD2345" });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, {
        userId: "ABCD2345",
        username: "Alice",
    });
});

test("public user lookup returns 404 when the ID is unknown", async (t) => {
    t.mock.method(User, "findOne", () => ({
        select: () => Promise.resolve(null),
    }));

    const res = makeResponse();
    await handleFetchPublicUser({ params: { userId: "UNKNOWN1" } }, res);

    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, "USER_NOT_FOUND");
});

test("public user lookup rejects an empty ID without querying users", async (t) => {
    let queryCalls = 0;
    t.mock.method(User, "findOne", () => {
        queryCalls += 1;
    });

    const res = makeResponse();
    await handleFetchPublicUser({ params: { userId: "   " } }, res);

    assert.equal(res.statusCode, 400);
    assert.equal(queryCalls, 0);
});

test("direct conversation handler returns the conversation and other participant", async (t) => {
    t.mock.method(User, "findOne", () => ({
        select: () => Promise.resolve({
            _id: "target-user-object-id",
            userId: "TARGET12",
            username: "Target"
        })
    }));
    t.mock.method(DirectConversation, "findOneAndUpdate", async () => ({
        _id: "conversation-id"
    }));

    const res = makeResponse();
    await handleGetOrCreateDirectConversation(
        {
            body: { userId: " TARGET12 " },
            user: { userObjectId: "current-user-id" }
        },
        res
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual(res.body.data, {
        conversationId: "conversation-id",
        participant: { userId: "TARGET12", username: "Target" }
    });
});

test("direct conversation handler rejects missing target IDs", async () => {
    const res = makeResponse();
    await handleGetOrCreateDirectConversation(
        { body: {}, user: { userObjectId: "current-user-id" } },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, "INVALID_USER_ID_FORMAT");
});

test("direct conversation list handler returns the authenticated user's conversations", async (t) => {
    let queryFilter;
    const conversations = [{
        _id: "conversation-id",
        participantOne: {
            _id: "current-user-id",
            userId: "CURRENT1",
            username: "Current"
        },
        participantTwo: {
            _id: "target-user-id",
            userId: "TARGET12",
            username: "Target"
        }
    }];
    const query = {
        sort() { return this; },
        populate() { return this; },
        then(resolve, reject) { return Promise.resolve(conversations).then(resolve, reject); }
    };
    t.mock.method(DirectConversation, "find", (filter) => {
        queryFilter = filter;
        return query;
    });

    const res = makeResponse();
    await handleFetchDirectConversations(
        { user: { userObjectId: "current-user-id" } },
        res
    );

    assert.equal(res.statusCode, 200);
    assert.deepEqual(queryFilter, {
        $or: [
            { participantOne: "current-user-id" },
            { participantTwo: "current-user-id" }
        ]
    });
    assert.deepEqual(res.body.data.conversations, [{
        conversationId: "conversation-id",
        participant: { userId: "TARGET12", username: "Target" }
    }]);
});

test("direct message history handler hides conversations the user does not participate in", async (t) => {
    let messageQueries = 0;
    t.mock.method(DirectConversation, "findOne", () => ({
        select: async () => null
    }));
    t.mock.method(Message, "find", () => {
        messageQueries += 1;
    });

    const res = makeResponse();
    await handleFetchDirectConversationMessages(
        {
            params: { conversationId: "507f1f77bcf86cd799439021" },
            query: {},
            user: { userObjectId: "current-user-id" }
        },
        res
    );

    assert.equal(res.statusCode, 404);
    assert.equal(res.body.error.code, "DIRECT_CONVERSATION_NOT_FOUND");
    assert.equal(messageQueries, 0);
});

test("direct message history handler rejects invalid conversation IDs", async (t) => {
    let conversationQueries = 0;
    t.mock.method(DirectConversation, "findOne", () => {
        conversationQueries += 1;
    });

    const res = makeResponse();
    await handleFetchDirectConversationMessages(
        {
            params: { conversationId: "invalid-id" },
            query: {},
            user: { userObjectId: "current-user-id" }
        },
        res
    );

    assert.equal(res.statusCode, 400);
    assert.equal(res.body.error.code, "INVALID_CONVERSATION_ID");
    assert.equal(conversationQueries, 0);
});

test("room-info handler denies a user without membership", async (t) => {
    const roomLookupCalls = mockRoomLookup(t);
    t.mock.method(Membership, "exists", async () => null);

    const res = makeResponse();
    await handleFetchRoomInfo(
        {
            params: { roomCode: "ABCD2345" },
            user: { userObjectId: "user-id" },
        },
        res
    );

    assert.equal(res.statusCode, 403);
    assert.equal(roomLookupCalls(), 1);
});

test("room-delete handler denies a non-creator without side effects", async (t) => {
    mockRoomLookup(t);
    t.mock.method(Membership, "exists", async () => null);

    let deleteCalls = 0;
    let membershipUpdateCalls = 0;
    let broadcastCalls = 0;

    t.mock.method(Room, "findOneAndUpdate", async () => {
        deleteCalls += 1;
        return null;
    });
    t.mock.method(Membership, "updateMany", async () => {
        membershipUpdateCalls += 1;
    });

    const io = {
        to() {
            broadcastCalls += 1;
            return { emit() {} };
        },
    };

    const res = makeResponse();
    await handleDeleteRoom(
        {
            body: { roomCode: "ABCD2345" },
            user: { userObjectId: "user-id" },
        },
        res,
        io
    );

    assert.equal(res.statusCode, 401);
    assert.equal(deleteCalls, 0);
    assert.equal(membershipUpdateCalls, 0);
    assert.equal(broadcastCalls, 0);
});

for (const content of ["   ", null]) {
    test(`chat handler rejects invalid content (${String(content)}) without storing or broadcasting`, async (t) => {
        let persistenceAttempts = 0;
        let broadcastAttempts = 0;

        t.mock.method(User, "exists", async () => {
            persistenceAttempts += 1;
            throw new Error("Persistence should not be reached");
        });

        const acknowledgements = [];
        const socket = {
            id: "socket-id",
            activeRoomCode: "ABCD2345",
            user: { userObjectId: "user-id", username: "Alice" },
            to() {
                broadcastAttempts += 1;
                return { emit() {} };
            },
            emit() {},
        };

        await handleChat(socket, "temporary-id", content, (result) => {
            acknowledgements.push(result);
        });

        assert.equal(acknowledgements.length, 1);
        assert.equal(acknowledgements[0].status, "error");
        assert.equal(persistenceAttempts, 0);
        assert.equal(broadcastAttempts, 0);
    });
}

test("chat handler persists a valid message before broadcasting it", async (t) => {
    const events = [];
    let storedDocument;

    t.mock.method(User, "exists", async () => ({ _id: "user-id" }));
    t.mock.method(Room, "findOne", () => ({
        select: () => Promise.resolve({ _id: "room-id" }),
    }));
    t.mock.method(Membership, "exists", async () => ({
        _id: "membership-id"
    }));

    const savedMessage = {
        _id: "message-id",
        sender: "user-id",
        content: "hello",
        createdAt: new Date(),
        expiresAt: null,
    };

    t.mock.method(Message, "create", async (document) => {
        storedDocument = document;
        events.push("persist");
        return savedMessage;
    });

    const socket = {
        id: "socket-id",
        activeRoomCode: "ABCD2345",
        user: { userObjectId: "user-id", username: "Alice" },
        to() {
            return {
                emit() {
                    events.push("broadcast");
                },
            };
        },
        emit() {},
    };

    let acknowledgement;
    await handleChat(socket, "temporary-id", "  hello  ", (result) => {
        events.push("acknowledge");
        acknowledgement = result;
    });

    assert.equal(storedDocument.content, "hello");
    assert.deepEqual(events, ["persist", "broadcast", "acknowledge"]);
    assert.equal(acknowledgement.status, "success");
    assert.equal(acknowledgement.tmpId, "temporary-id");
});