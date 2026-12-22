// get-paginated-direct-conversation-service.js

import { Types } from "mongoose";
import { DirectConversation } from "../../../models/direct-conversation-model.js";
import { Message } from "../../../models/message-model.js";
import { INITIAL_MESSAGE_LIMIT, MESSAGE_FETCH_LIMIT } from "../../../config/constants.js";

// Retrieve part of the DM messages (via pagination) from the database
async function getPaginatedDirectConversation(conversationId, userObjectId, cursor = null) {
    try {
        let cursorDate = null;
        let cursorObjectId = null;

        if (cursor !== null) {
            // Check cursor format
            if (
                typeof cursor !== "object" ||
                Array.isArray(cursor) ||
                typeof cursor.createdAt !== "string" ||
                typeof cursor.messageObjectId !== "string" ||
                !/^[a-fA-F0-9]{24}$/.test(cursor.messageObjectId)
            ) {
                return { kind: "invalid_cursor" };
            }

            // Get cursor creation date
            cursorDate = new Date(cursor.createdAt);
            // Check cursorDate format
            if (
                Number.isNaN(cursorDate.getTime()) ||
                cursorDate.toISOString() !== cursor.createdAt
            ) {
                return { kind: "invalid_cursor" };
            }
            // Get cursor object id
            cursorObjectId = new Types.ObjectId(cursor.messageObjectId);
        }

        // Search for the DM document in the database
        const conversation = await DirectConversation.findOne({
            _id: conversationId,
            $or: [
                { participantOne: userObjectId },
                { participantTwo: userObjectId }
            ]
        }).select("_id");

        // Handle DM not found error
        if (!conversation) return { kind: "not_found" };

        // Initialize the query used for searching DM messages in the database
        const query = {
            directConversation: conversation._id,
            $and: [
                {
                    $or: [
                        { expiresAt: null },
                        { expiresAt: { $gt: new Date() } }
                    ]
                }
            ]
        };

        // Update the query with cursor, if any
        if (cursor !== null) {
            query.$and.push({
                $or: [
                    { createdAt: { $lt: cursorDate } },
                    {
                        createdAt: cursorDate,
                        _id: { $lt: cursorObjectId }
                    }
                ]
            });
        }

        // Search DM messages in the database using the query
        const limit = cursor === null ? INITIAL_MESSAGE_LIMIT : MESSAGE_FETCH_LIMIT;
        const messages = await Message.find(query)
            .select("sender content type createdAt")
            .sort({ createdAt: -1, _id: -1 })
            .limit(limit + 1)
            .populate({
                path: "sender",
                select: "userId username -_id"
            })
            .lean();

        // Indicator on whether there are more messages in this DM to fetch
        const hasMore = messages.length > limit;
        if (hasMore) messages.pop();

        // Format the retrieved messages for easier processing on client side
        const formattedMessages = messages
            .reverse()
            .map((message) => ({
                messageObjectId: message._id,
                userId: message.sender?.userId ?? null,
                username: message.sender?.username ?? "Unknown User",
                content: message.content,
                type: message.type,
                createdAt: message.createdAt
            }));

        return {
            kind: "messages",
            messages: formattedMessages,
            nextCursor: formattedMessages.length > 0
                ? {
                    createdAt: formattedMessages[0].createdAt,
                    messageObjectId: formattedMessages[0].messageObjectId
                }
                : null,
            hasMore
        };
    } catch (error) {
        // Handle other errors
        console.error("Failed to retrieve direct conversation messages:", error);
        throw error;
    }
}

export { getPaginatedDirectConversation };
