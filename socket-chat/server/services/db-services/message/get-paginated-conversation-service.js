// get-paginated-conversation-service.js

import { Types } from "mongoose";
import { Message } from "../../../models/message-model.js";
import { findRoom } from "../room/find-room-service.js";
import { INITIAL_MESSAGE_LIMIT, MESSAGE_FETCH_LIMIT } from "../../../config/constants.js";

// Retrieve part of the conversation (via pagination) sent to the room from the database
async function getPaginatedConversation(normalizedRoomCode, cursor = null) {
    try {
        let cursorDate = null;
        let cursorObjectId = null;

        // Pagination (i.e. resume from where the message-fetching ended last time) using createdAt cursor
        // If cursor is null, it means that the conversation retrieval is called the first time
        // If cursor is not null, it means that the conversation retrieval is called again later
        // Note: cursor should not be trimmed before or after validation
        if (cursor !== null) {
            if (
                typeof cursor !== "object" ||
                cursor === null ||
                Array.isArray(cursor) ||
                typeof cursor.createdAt !== "string" ||
                typeof cursor.messageObjectId !== "string" ||
                !/^[a-fA-F0-9]{24}$/.test(cursor.messageObjectId)
            ) {
                return {
                    success: false,
                    statusCode: 400,
                    message: "Invalid cursor"
                };
            }

            cursorDate = new Date(cursor.createdAt); // try to construct a Date object from the input cursor
            if (
                Number.isNaN(cursorDate.getTime()) ||
                cursorDate.toISOString() !== cursor.createdAt
            ) {
                return {
                    success: false,
                    statusCode: 400, 
                    message: "Invalid cursor"
                }
            }
            cursorObjectId = new Types.ObjectId(cursor.messageObjectId);
        }

                // Fetch the target room
        const room = await findRoom(normalizedRoomCode).select("_id").lean();
        if (!room) throw new Error("Room not found");

        // Initialize a query used to fetch messages in the target room
        const query = {
            room: room._id,
            $and: [
                {
                    $or: [
                        { expiresAt: null },
                        { expiresAt: { $gt: new Date() } }
                    ]
                }
            ]
        };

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

        // The limit amount for message fetching should be the initial limit if the cursor is null,
        // and it should be the fetching limit if the cursor is not null (cursor explained above).
        const limit = cursor === null ? INITIAL_MESSAGE_LIMIT : MESSAGE_FETCH_LIMIT;

        // Fetch some of the conversation sent over the target room using the Message model
        const messages = await Message.find(query)
            .select("sender content type createdAt")
            .sort({ createdAt: -1, _id: -1 }) // newest messages first, id as tie-breaker
            .limit(limit + 1) // fetch one extra message document than requested to indicate whether there are older messages to fetch or not
            .populate({
                path: "sender",
                select: "userId username -_id" 
            }) // convert user object id to user public id
            .lean();

        // Indicate whether there are older messages to fetch or not
        const hasMore = messages.length > limit;
        // If there are, pop the extra message fetched before formatting the rest
        if (hasMore) messages.pop();

        // Format the messages to access attributes easier on client side
        const formattedMessages = messages
            .reverse() // Reverse the message so that oldest messages first, and newest messages last
            .map(msg => ({
                messageObjectId: msg._id,
                userId: msg.sender?.userId ?? null,
                username: msg.sender?.username ?? "Unknown User",
                content: msg.content,
                type: msg.type,
                createdAt: msg.createdAt,
            }));

        // Return the requested messages, the cursor for the next message-fetching, and the hasMore indicator
        return {
            success: true,
            messages: formattedMessages, // messages with oldest first, newest last
            nextCursor: formattedMessages.length > 0 // the fields of the oldest msg in this batch
                ? {
                    createdAt: formattedMessages[0].createdAt,
                    messageObjectId: formattedMessages[0].messageObjectId
                }
                : null,
            hasMore // whether there are messages of the room to be fetched
        };
    } catch (err) {
        console.error("Failed to retrieve message conversation with pagination:", err);
        throw err;
    }
}

export { getPaginatedConversation };