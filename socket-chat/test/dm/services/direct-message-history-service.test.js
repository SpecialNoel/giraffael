// direct-message-history-service.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { DirectConversation } from "../../../server/models/direct-conversation-model.js";
import { Message } from "../../../server/models/message-model.js";
import { getPaginatedDirectConversation } from "../../../server/services/db-services/direct-message/get-paginated-direct-conversation-service.js";

const currentUserObjectId = "507f1f77bcf86cd799439011";
const conversationId = "507f1f77bcf86cd799439021";

function mockConversationLookup(t, conversation) {
    let filter;
    const query = {
        select(fields) {
            assert.equal(fields, "_id");
            return Promise.resolve(conversation);
        }
    };
    t.mock.method(DirectConversation, "findOne", (queryFilter) => {
        filter = queryFilter;
        return query;
    });
    return () => filter;
}

function mockMessageQuery(t, messages) {
    const calls = { filter: null, sort: null, limit: null, selected: null, populated: null };
    const query = {
        select(fields) {
            calls.selected = fields;
            return this;
        },
        sort(sort) {
            calls.sort = sort;
            return this;
        },
        limit(limit) {
            calls.limit = limit;
            return this;
        },
        populate(options) {
            calls.populated = options;
            return this;
        },
        lean() {
            return Promise.resolve(messages);
        }
    };
    t.mock.method(Message, "find", (filter) => {
        calls.filter = filter;
        return query;
    });
    return calls;
}

test("getPaginatedDirectConversation checks participation and formats newest page chronologically", async (t) => {
    const currentUser = { _id: currentUserObjectId };
    const otherUserId = "507f1f77bcf86cd799439012";
    const getConversationFilter = mockConversationLookup(t, {
        _id: conversationId,
        participantOne: currentUser,
        participantTwo: { _id: otherUserId }
    });
    const calls = mockMessageQuery(t, [
        {
            _id: "507f1f77bcf86cd799439032",
            sender: { userId: "TARGET12", username: "Target" },
            content: "newer",
            type: "text",
            createdAt: "2026-12-20T10:01:00.000Z"
        },
        {
            _id: "507f1f77bcf86cd799439031",
            sender: { userId: "CURRENT1", username: "Current" },
            content: "older",
            type: "text",
            createdAt: "2026-12-20T10:00:00.000Z"
        }
    ]);

    const result = await getPaginatedDirectConversation(
        conversationId,
        currentUserObjectId
    );

    assert.deepEqual(getConversationFilter(), {
        _id: conversationId,
        $or: [
            { participantOne: currentUserObjectId },
            { participantTwo: currentUserObjectId }
        ]
    });
    assert.deepEqual(calls.filter.directConversation, conversationId);
    assert.deepEqual(calls.sort, { createdAt: -1, _id: -1 });
    assert.equal(calls.limit, 11);
    assert.equal(calls.selected, "sender content type createdAt");
    assert.deepEqual(result, {
        kind: "messages",
        messages: [
            {
                messageObjectId: "507f1f77bcf86cd799439031",
                userId: "CURRENT1",
                username: "Current",
                content: "older",
                type: "text",
                createdAt: "2026-12-20T10:00:00.000Z"
            },
            {
                messageObjectId: "507f1f77bcf86cd799439032",
                userId: "TARGET12",
                username: "Target",
                content: "newer",
                type: "text",
                createdAt: "2026-12-20T10:01:00.000Z"
            }
        ],
        nextCursor: {
            createdAt: "2026-12-20T10:00:00.000Z",
            messageObjectId: "507f1f77bcf86cd799439031"
        },
        hasMore: false
    });
});

test("getPaginatedDirectConversation returns not-found for non-participants without querying messages", async (t) => {
    mockConversationLookup(t, null);
    let messageQueryCount = 0;
    t.mock.method(Message, "find", () => {
        messageQueryCount += 1;
    });

    const result = await getPaginatedDirectConversation(
        conversationId,
        currentUserObjectId
    );

    assert.deepEqual(result, { kind: "not_found" });
    assert.equal(messageQueryCount, 0);
});

test("getPaginatedDirectConversation rejects malformed cursors without querying messages", async (t) => {
    mockConversationLookup(t, { _id: conversationId });
    let messageQueryCount = 0;
    t.mock.method(Message, "find", () => {
        messageQueryCount += 1;
    });

    const result = await getPaginatedDirectConversation(
        conversationId,
        currentUserObjectId,
        { createdAt: "not-a-date", messageObjectId: "invalid" }
    );

    assert.deepEqual(result, { kind: "invalid_cursor" });
    assert.equal(messageQueryCount, 0);
});
