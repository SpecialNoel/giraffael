// create-room-service.test.js

import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import { Membership } from "../../../server/models/membership-model.js";
import { Room } from "../../../server/models/room-model.js";
import { User } from "../../../server/models/user-model.js";
import { createRoom } from "../../../server/services/db-services/room/create-room-service.js";

const userId = "507f1f77bcf86cd799439011";
const room = {
    _id: "507f1f77bcf86cd799439012",
    roomCode: "ABCD2345",
    roomName: "Example room",
};

function makeQuery(value, onSession = () => {}) {
    const query = {
        session(receivedSession) {
            onSession(receivedSession);
            return query;
        },
        then(resolve, reject) {
            return Promise.resolve(value).then(resolve, reject);
        },
    };

    return query;
}

function configureTransactionMocks(t, {
    user = { _id: userId },
    roomCreate,
    membershipCreate,
} = {}) {
    t.mock.method(console, "log", () => {});
    t.mock.method(console, "error", () => {});

    const calls = [];
    const session = {
        async withTransaction(callback) {
            calls.push("transaction");
            return await callback();
        },
        async endSession() {
            calls.push("endSession");
        },
    };

    t.mock.method(mongoose, "startSession", async () => session);
    t.mock.method(
        User,
        "findById",
        (id) => makeQuery(user, (receivedSession) => {
            assert.equal(id, userId);
            assert.equal(receivedSession, session);
        })
    );
    const roomCreateMock = t.mock.method(
        Room,
        "create",
        roomCreate ?? (async () => [room])
    );
    t.mock.method(Room, "findOne", (filter) => ({
        select(projection) {
            assert.deepEqual(filter, { roomCode: room.roomCode, deleted: false });
            assert.equal(projection, "_id");
            return makeQuery(
                { _id: room._id },
                (receivedSession) => assert.equal(receivedSession, session)
            );
        },
    }));
    t.mock.method(
        Membership,
        "findOne",
        (filter) => makeQuery(null, (receivedSession) => {
            assert.deepEqual(filter, {
                userObjectId: userId,
                roomObjectId: room._id,
                active: false,
            });
            assert.equal(receivedSession, session);
        })
    );
    t.mock.method(
        Membership,
        "create",
        membershipCreate ?? (async (documents, options) => {
            assert.deepEqual(documents, [{
                userObjectId: userId,
                roomObjectId: room._id,
                role: "creator",
                active: true,
            }]);
            assert.deepEqual(options, { session });
            return [{ _id: "membership-id", ...documents[0] }];
        })
    );

    return { calls, roomCreateMock, session };
}

test("createRoom creates the room and creator membership in one transaction", async (t) => {
    const { calls, roomCreateMock, session } = configureTransactionMocks(t, {
        roomCreate: async (documents, options) => {
            assert.equal(options.session, session);
            assert.equal(documents[0].roomName, "Example room");
            return [room];
        },
    });

    const result = await createRoom("Example room", userId);

    assert.equal(result, room);
    assert.equal(roomCreateMock.mock.callCount(), 1);
    assert.deepEqual(calls, ["transaction", "endSession"]);
});

test("createRoom retries duplicate room codes and always closes the session", async (t) => {
    let attempts = 0;
    const duplicateKeyError = Object.assign(new Error("Duplicate room code"), { code: 11000 });
    const { calls, session } = configureTransactionMocks(t, {
        roomCreate: async (documents, options) => {
            assert.equal(options.session, session);
            attempts += 1;
            if (attempts === 1) throw duplicateKeyError;
            return [room];
        },
    });

    await createRoom("Example room", userId);

    assert.equal(attempts, 2);
    assert.deepEqual(calls, ["transaction", "endSession"]);
});

test("createRoom does not create a room when its creator is missing", async (t) => {
    const { calls, roomCreateMock } = configureTransactionMocks(t, { user: null });

    await assert.rejects(createRoom("Example room", userId), /Creator not found/);

    assert.equal(roomCreateMock.mock.callCount(), 0);
    assert.deepEqual(calls, ["transaction", "endSession"]);
});

test("createRoom rejects when creator membership creation fails and closes the session", async (t) => {
    const { calls } = configureTransactionMocks(t, {
        membershipCreate: async () => {
            throw new Error("membership write failed");
        },
    });

    await assert.rejects(createRoom("Example room", userId), /membership write failed/);

    assert.deepEqual(calls, ["transaction", "endSession"]);
});
