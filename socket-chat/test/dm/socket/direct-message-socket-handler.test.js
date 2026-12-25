// direct-message-socket-handler.text.js

import test from "node:test";
import assert from "node:assert/strict";

import { DirectConversation } from "../../../server/models/direct-conversation-model.js";
import { Message } from "../../../server/models/message-model.js";
import { User } from "../../../server/models/user-model.js";
import {
    enterDirectConversation,
    exitDirectConversation,
    handleDirectChat,
    registerDirectMessageHandlers
} from "../../../server/services/socket/handlers/direct-message-handler.js";

const conversationId = "507f1f77bcf86cd799439021";
const participantId = "507f1f77bcf86cd799439011";
const dmRoomName = `direct:${conversationId}`;

function makeSocket() {
    const handlers = new Map();
    const socket = {
        id: "socket-id",
        user: {
            userObjectId: participantId,
            userId: "CURRENT1",
            username: "Current"
        },
        joined: [],
        left: [],
        events: [],
        on(name, handler) {
            handlers.set(name, handler);
        },
        async join(room) {
            this.joined.push(room);
        },
        async leave(room) {
            this.left.push(room);
        },
        emit(name, payload) {
            this.events.push({ name, payload });
        },
        to(room) {
            return {
                emit: (name, payload) => this.events.push({ room, name, payload })
            };
        },
        handler(name) {
            return handlers.get(name);
        }
    };
    return socket;
}

test("enter direct conversation joins only after participant authorization", async (t) => {
    let queryFilter;
    t.mock.method(DirectConversation, "findOne", (filter) => {
        queryFilter = filter;
        return { select: async () => ({ _id: conversationId }) };
    });

    const socket = makeSocket();
    let acknowledgement;
    await enterDirectConversation(
        socket,
        conversationId,
        (result) => { acknowledgement = result; }
    );

    assert.deepEqual(queryFilter, {
        _id: conversationId,
        $or: [
            { participantOne: participantId },
            { participantTwo: participantId }
        ]
    });
    assert.deepEqual(socket.joined, [dmRoomName]);
    assert.equal(socket.activeDirectConversationId, conversationId);
    assert.deepEqual(acknowledgement, {
        status: "success",
        conversationId
    });
});

test("enter direct conversation denies non-participants without joining", async (t) => {
    t.mock.method(DirectConversation, "findOne", () => ({
        select: async () => null
    }));

    const socket = makeSocket();
    let acknowledgement;
    await enterDirectConversation(
        socket,
        conversationId,
        (result) => { acknowledgement = result; }
    );

    assert.deepEqual(socket.joined, []);
    assert.equal(socket.activeDirectConversationId, null);
    assert.equal(acknowledgement.status, "error");
    assert.equal(acknowledgement.code, "DIRECT_CONVERSATION_NOT_FOUND");
});

test("exit direct conversation leaves only the requested active DM", async () => {
    const socket = makeSocket();
    socket.activeDirectConversationId = conversationId;
    let acknowledgement;

    await exitDirectConversation(
        socket,
        conversationId,
        (result) => { acknowledgement = result; }
    );

    assert.deepEqual(socket.left, [dmRoomName]);
    assert.equal(socket.activeDirectConversationId, null);
    assert.deepEqual(acknowledgement, { status: "success", conversationId });
});

test("direct chat persists a message and broadcasts it to other participants", async (t) => {
    const message = {
        _id: "507f1f77bcf86cd799439031",
        createdAt: new Date("2026-12-20T10:00:00.000Z")
    };
    const socket = makeSocket();
    socket.activeDirectConversationId = conversationId;
    t.mock.method(User, "exists", async () => ({ _id: participantId }));
    t.mock.method(DirectConversation, "findOne", () => ({
        select: async () => ({ _id: conversationId })
    }));
    t.mock.method(DirectConversation, "updateOne", async () => ({
        matchedCount: 1
    }));
    t.mock.method(Message, "create", async (document) => {
        assert.deepEqual(document, {
            directConversation: conversationId,
            sender: participantId,
            content: "Hello",
            type: "text",
            expiresAt: null
        });
        return message;
    });

    let acknowledgement;
    await handleDirectChat(
        socket,
        { conversationId, tmpId: "temporary-id", content: " Hello " },
        (result) => { acknowledgement = result; }
    );

    const delivery = socket.events.find((event) => event.name === "directChatMessageReceived");
    assert.equal(delivery.room, dmRoomName);
    assert.equal(delivery.payload.conversationId, conversationId);
    assert.deepEqual(delivery.payload.message, {
        messageObjectId: message._id,
        userId: "CURRENT1",
        username: "Current",
        content: "Hello",
        type: "text",
        createdAt: message.createdAt
    });
    assert.deepEqual(acknowledgement, {
        status: "success",
        tmpId: "temporary-id",
        message: delivery.payload.message
    });
});

test("direct chat rejects a conversation that is not active on the socket", async (t) => {
    const socket = makeSocket();
    let messageCreates = 0;
    t.mock.method(Message, "create", async () => {
        messageCreates += 1;
    });
    let acknowledgement;

    await handleDirectChat(
        socket,
        { conversationId, tmpId: "temporary-id", content: "Hello" },
        (result) => { acknowledgement = result; }
    );

    assert.equal(messageCreates, 0);
    assert.equal(acknowledgement.status, "error");
    assert.equal(acknowledgement.code, "NO_ACTIVE_DIRECT_CONVERSATION");
});

test("direct chat rejects invalid content without database writes", async (t) => {
    const socket = makeSocket();
    socket.activeDirectConversationId = conversationId;
    let conversationLookups = 0;
    t.mock.method(DirectConversation, "findOne", () => {
        conversationLookups += 1;
    });
    let acknowledgement;

    await handleDirectChat(
        socket,
        { conversationId, tmpId: "temporary-id", content: "   " },
        (result) => { acknowledgement = result; }
    );

    assert.equal(conversationLookups, 0);
    assert.equal(acknowledgement.status, "error");
});

test("registered direct message listeners route socket events to handlers", async () => {
    const socket = makeSocket();
    registerDirectMessageHandlers(socket);

    assert.equal(typeof socket.handler("enterDirectConversation"), "function");
    assert.equal(typeof socket.handler("exitDirectConversation"), "function");
    assert.equal(typeof socket.handler("directChatMessage"), "function");
});
