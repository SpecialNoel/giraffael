// join-room-service.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { Membership } from "../../../server/models/membership-model.js";
import { Room } from "../../../server/models/room-model.js";
import { joinRoom } from "../../../server/services/db-services/membership/join-room-service.js";

const userId = "507f1f77bcf86cd799439011";
const roomId = "507f1f77bcf86cd799439012";
const roomCode = "ABCD2345";

function mockRoom(t, result = { _id: roomId }) {
    t.mock.method(Room, "findOne", (filter) => ({
        select(projection) {
            assert.deepEqual(filter, { roomCode, deleted: false });
            assert.equal(projection, "_id");
            return Promise.resolve(result);
        },
    }));
}

test("joinRoom reactivates an existing membership without changing its role", async (t) => {
    t.mock.method(console, "log", () => {});

    mockRoom(t);
    const membership = {
        active: false,
        role: "creator",
        async save(options) {
            assert.deepEqual(options, { session: null });
        },
    };
    t.mock.method(Membership, "findOne", (filter) => {
        assert.deepEqual(filter, {
            userObjectId: userId,
            roomObjectId: roomId,
            active: false,
        });
        return Promise.resolve(membership);
    });
    const createMembership = t.mock.method(Membership, "create", async () => {
        throw new Error("Should not create a second membership");
    });

    const result = await joinRoom(userId, roomCode, "member");

    assert.equal(result.success, true);
    assert.equal(result.membership, membership);
    assert.equal(membership.active, true);
    assert.equal(membership.role, "creator");
    assert.equal(createMembership.mock.callCount(), 0);
});

test("joinRoom creates a membership when the user has not joined before", async (t) => {
    mockRoom(t);
    t.mock.method(Membership, "findOne", async () => null);
    const membership = { _id: "membership-id" };
    const createMembership = t.mock.method(Membership, "create", async (documents, options) => {
        assert.deepEqual(documents, [{
            userObjectId: userId,
            roomObjectId: roomId,
            role: "member",
            active: true,
        }]);
        assert.deepEqual(options, {});
        return [membership];
    });

    const result = await joinRoom(userId, roomCode, "member");

    assert.equal(result.success, true);
    assert.equal(result.membership, membership);
    assert.equal(createMembership.mock.callCount(), 1);
});

test("joinRoom reports a missing room without looking up membership", async (t) => {
    mockRoom(t, null);
    const membershipLookup = t.mock.method(Membership, "findOne", async () => null);

    const result = await joinRoom(userId, roomCode, "member");

    assert.deepEqual(result, {
        success: false,
        reason: "ROOM_NOT_FOUND",
        membership: null,
    });
    assert.equal(membershipLookup.mock.callCount(), 0);
});

test("joinRoom maps duplicate membership errors to ALREADY_IN_ROOM", async (t) => {
    mockRoom(t);
    t.mock.method(Membership, "findOne", async () => null);
    t.mock.method(Membership, "create", async () => {
        throw Object.assign(new Error("Duplicate membership"), { code: 11000 });
    });

    const result = await joinRoom(userId, roomCode, "member");

    assert.deepEqual(result, {
        success: false,
        reason: "ALREADY_IN_ROOM",
        membership: null,
    });
});
