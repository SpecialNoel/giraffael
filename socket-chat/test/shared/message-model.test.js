// message-model.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { Message } from "../../server/models/message-model.js";

const userId = "507f1f77bcf86cd799439011";
const roomId = "507f1f77bcf86cd799439012";
const directConversationId = "507f1f77bcf86cd799439013";

test("message model accepts room messages without a direct conversation", async () => {
    const message = new Message({
        room: roomId,
        sender: userId,
        content: "Room message"
    });

    await assert.doesNotReject(message.validate());
});

test("message model accepts direct messages without a room", async () => {
    const message = new Message({
        directConversation: directConversationId,
        sender: userId,
        content: "Direct message"
    });

    await assert.doesNotReject(message.validate());
});

test("message model rejects a message assigned to both or neither conversation type", async () => {
    const noConversation = new Message({
        sender: userId,
        content: "Unassociated message"
    });
    const bothConversations = new Message({
        room: roomId,
        directConversation: directConversationId,
        sender: userId,
        content: "Ambiguous message"
    });

    await assert.rejects(noConversation.validate(), (error) => {
        assert.ok(error.errors.room);
        assert.ok(error.errors.directConversation);
        return true;
    });
    await assert.rejects(bothConversations.validate(), (error) => {
        assert.ok(error.errors.directConversation);
        return true;
    });
});
