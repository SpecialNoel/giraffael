// direct-conversation-service.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { DirectConversation } from "../../../server/models/direct-conversation-model.js";
import { User } from "../../../server/models/user-model.js";
import { getOrCreateDirectConversation } from "../../../server/services/db-services/direct-message/get-or-create-direct-conversation-service.js";

const currentUserObjectId = "507f1f77bcf86cd799439011";
const targetUserObjectId = "507f1f77bcf86cd799439012";
const participants = {
    participantOne: currentUserObjectId,
    participantTwo: targetUserObjectId
};

function mockTargetUser(t, targetUser = {
    _id: targetUserObjectId,
    userId: "TARGET12",
    username: "Target"
}) {
    t.mock.method(User, "findOne", (filter) => {
        assert.deepEqual(filter, { userId: "TARGET12" });
        return {
            select(fields) {
                assert.equal(fields, "_id userId username");
                return Promise.resolve(targetUser);
            }
        };
    });
}

test("getOrCreateDirectConversation creates a canonical participant pair", async (t) => {
    mockTargetUser(t);
    let updateArguments;
    const conversation = { _id: "conversation-id" };
    t.mock.method(DirectConversation, "findOneAndUpdate", async (...args) => {
        updateArguments = args;
        return conversation;
    });

    const result = await getOrCreateDirectConversation(currentUserObjectId, "TARGET12");

    assert.deepEqual(updateArguments, [
        participants,
        { $setOnInsert: participants },
        { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    ]);
    assert.deepEqual(result, {
        kind: "conversation",
        conversationId: "conversation-id",
        participant: { userId: "TARGET12", username: "Target" }
    });
});

test("getOrCreateDirectConversation uses the unique pair regardless of caller order", async (t) => {
    mockTargetUser(t, {
        _id: currentUserObjectId,
        userId: "TARGET12",
        username: "Target"
    });
    let filter;
    t.mock.method(DirectConversation, "findOneAndUpdate", async (query) => {
        filter = query;
        return { _id: "conversation-id" };
    });

    await getOrCreateDirectConversation(targetUserObjectId, "TARGET12");

    assert.deepEqual(filter, {
        participantOne: currentUserObjectId,
        participantTwo: targetUserObjectId
    });
});

test("getOrCreateDirectConversation reuses the conversation after an upsert race", async (t) => {
    mockTargetUser(t);
    const duplicateKeyError = Object.assign(new Error("duplicate pair"), { code: 11000 });
    t.mock.method(DirectConversation, "findOneAndUpdate", async () => {
        throw duplicateKeyError;
    });
    t.mock.method(DirectConversation, "findOne", async (filter) => {
        assert.deepEqual(filter, participants);
        return { _id: "existing-conversation-id" };
    });

    const result = await getOrCreateDirectConversation(currentUserObjectId, "TARGET12");

    assert.equal(result.conversationId, "existing-conversation-id");
});

test("getOrCreateDirectConversation reports an unknown target user", async (t) => {
    mockTargetUser(t, null);
    let createAttempts = 0;
    t.mock.method(DirectConversation, "findOneAndUpdate", async () => {
        createAttempts += 1;
    });

    const result = await getOrCreateDirectConversation(currentUserObjectId, "TARGET12");

    assert.deepEqual(result, { kind: "not_found" });
    assert.equal(createAttempts, 0);
});

test("getOrCreateDirectConversation rejects a self-DM", async (t) => {
    mockTargetUser(t, {
        _id: currentUserObjectId,
        userId: "TARGET12",
        username: "Current user"
    });
    let createAttempts = 0;
    t.mock.method(DirectConversation, "findOneAndUpdate", async () => {
        createAttempts += 1;
    });

    const result = await getOrCreateDirectConversation(currentUserObjectId, "TARGET12");

    assert.deepEqual(result, { kind: "self" });
    assert.equal(createAttempts, 0);
});
