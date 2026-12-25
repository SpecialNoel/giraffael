// direct-conversation-list-service.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { DirectConversation } from "../../../server/models/direct-conversation-model.js";
import { getDirectConversationSummaries } from "../../../server/services/db-services/direct-message/get-direct-conversation-summaries-service.js";

const currentUserObjectId = "507f1f77bcf86cd799439011";

function mockConversationQuery(t, conversations) {
    const calls = { filter: null, sort: null, populated: [] };
    const query = {
        sort(sort) {
            calls.sort = sort;
            return this;
        },
        populate(path, select) {
            calls.populated.push({ path, select });
            return this;
        },
        then(resolve, reject) {
            return Promise.resolve(conversations).then(resolve, reject);
        }
    };

    t.mock.method(DirectConversation, "find", (filter) => {
        calls.filter = filter;
        return query;
    });

    return calls;
}

test("getDirectConversationSummaries returns only the other participant and sorts recent first", async (t) => {
    const calls = mockConversationQuery(t, [
        {
            _id: "conversation-one",
            participantOne: {
                _id: currentUserObjectId,
                userId: "CURRENT1",
                username: "Current"
            },
            participantTwo: {
                _id: "507f1f77bcf86cd799439012",
                userId: "TARGET12",
                username: "Target"
            }
        },
        {
            _id: "conversation-two",
            participantOne: {
                _id: "507f1f77bcf86cd799439013",
                userId: "OTHER123",
                username: null
            },
            participantTwo: {
                _id: currentUserObjectId,
                userId: "CURRENT1",
                username: "Current"
            }
        }
    ]);

    const result = await getDirectConversationSummaries(currentUserObjectId);

    assert.deepEqual(calls.filter, {
        $or: [
            { participantOne: currentUserObjectId },
            { participantTwo: currentUserObjectId }
        ]
    });
    assert.deepEqual(calls.sort, { updatedAt: -1, _id: -1 });
    assert.deepEqual(calls.populated, [
        { path: "participantOne", select: "userId username" },
        { path: "participantTwo", select: "userId username" }
    ]);
    assert.deepEqual(result, [
        {
            conversationId: "conversation-one",
            participant: { userId: "TARGET12", username: "Target" }
        },
        {
            conversationId: "conversation-two",
            participant: { userId: "OTHER123", username: null }
        }
    ]);
});

test("getDirectConversationSummaries omits conversations with a deleted participant", async (t) => {
    mockConversationQuery(t, [{
        _id: "orphaned-conversation",
        participantOne: null,
        participantTwo: {
            _id: currentUserObjectId,
            userId: "CURRENT1",
            username: "Current"
        }
    }]);

    assert.deepEqual(
        await getDirectConversationSummaries(currentUserObjectId),
        []
    );
});
