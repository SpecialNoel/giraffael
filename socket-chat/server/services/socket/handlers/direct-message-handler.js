// direct-message-handler.js

import { storeDirectTextMessage } from "../../db-services/direct-message/store-direct-message-service.js";
import { findDirectConversationForParticipant } from "../../db-services/direct-message/find-direct-conversation-for-participant-service.js";
import { validateMessageContentFormat } from "../../../../shared/validation/message-content-format-validator.js";

// Construct the socket room name for the DM
function directConversationRoomName(conversationId) {
    return `direct:${conversationId}`;
}

// Trigger the callback function with given result
function respond(callback, result) {
    if (typeof callback === "function") callback(result);
}

// Enqueue the DM request to handle multiple requests in a short span
function enqueueDirectConversationTransition(socket, transition) {
    const result = (socket.directConversationTransition ?? Promise.resolve())
        .then(transition);
    socket.directConversationTransition = result.catch(() => {});
    return result;
}

// Enter the target DM
async function enterDirectConversation(socket, conversationId, callback) {
    // Handle error where the DM id has invalid format
    if (
        typeof conversationId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(conversationId)
    ) {
        respond(callback, {
            status: "error",
            code: "INVALID_CONVERSATION_ID",
            message: "Invalid direct conversation."
        });
        return;
    }

    const requestId = (socket.directConversationRequestId ?? 0) + 1;
    socket.directConversationRequestId = requestId;

    await enqueueDirectConversationTransition(socket, async () => {
        try {
            const previousConversationId = socket.activeDirectConversationId;
            socket.activeDirectConversationId = null;
            // Leave the socket room of the previous DM, if any
            if (previousConversationId) {
                await socket.leave(directConversationRoomName(previousConversationId));
            }

            // Check if the DM exists, and if the user is one of its participant
            const conversation = await findDirectConversationForParticipant(
                conversationId,
                socket.user.userObjectId
            );
            // Handle the error where this enter-DM request is stale
            if (requestId !== socket.directConversationRequestId) {
                respond(callback, {
                    status: "error",
                    code: "STALE_CONVERSATION_REQUEST",
                    message: "Conversation selection changed."
                });
                return;
            }
            // Handle the error where the DM not found in database
            if (!conversation) {
                respond(callback, {
                    status: "error",
                    code: "DIRECT_CONVERSATION_NOT_FOUND",
                    message: "Direct conversation not found."
                });
                return;
            }

            // Join the user's socket to the corresponding socket room
            const roomName = directConversationRoomName(conversationId);
            await socket.join(roomName);
            if (requestId !== socket.directConversationRequestId) {
                await socket.leave(roomName);
                respond(callback, {
                    status: "error",
                    code: "STALE_CONVERSATION_REQUEST",
                    message: "Conversation selection changed."
                });
                return;
            }

            // Update the current active DM id
            socket.activeDirectConversationId = conversationId;
            respond(callback, { status: "success", conversationId });
        } catch (error) {
            console.error("Failed to enter direct conversation:", error);
            respond(callback, {
                status: "error",
                code: "DIRECT_CONVERSATION_ENTRY_FAILED",
                message: "Could not enter direct conversation."
            });
        }
    });
}

// Exit the current DM
async function exitDirectConversation(socket, conversationId, callback) {
    socket.directConversationRequestId = (socket.directConversationRequestId ?? 0) + 1;

    await enqueueDirectConversationTransition(socket, async () => {
        try {
            const activeConversationId = socket.activeDirectConversationId;
            // Handle error where the exiting DM is not the active DM
            if (
                activeConversationId &&
                conversationId !== activeConversationId
            ) {
                respond(callback, {
                    status: "error",
                    code: "DIRECT_CONVERSATION_NOT_ACTIVE",
                    message: "That direct conversation is not active."
                });
                return;
            }
            // Exit the DM, then leave the corresponding socket room
            if (activeConversationId) {
                socket.activeDirectConversationId = null;
                await socket.leave(directConversationRoomName(activeConversationId));
            }
            respond(callback, {
                status: "success",
                conversationId: conversationId ?? activeConversationId ?? null
            });
        } catch (error) {
            // Handle any error occurred
            console.error("Failed to exit direct conversation:", error);
            respond(callback, {
                status: "error",
                code: "DIRECT_CONVERSATION_EXIT_FAILED",
                message: "Could not exit direct conversation."
            });
        }
    });
}

// Store the DM message to the database, and notify the other participant of the DM about 
// this message via socket event
async function handleDirectChat(socket, { conversationId, tmpId, content } = {}, callback) {
    // Handle error where there is no active DM open
    if (
        typeof conversationId !== "string" ||
        conversationId !== socket.activeDirectConversationId
    ) {
        respond(callback, {
            status: "error",
            code: "NO_ACTIVE_DIRECT_CONVERSATION",
            message: "Open a direct conversation before sending a message."
        });
        return;
    }

    // Check format of the message content
    if (typeof content !== "string") {
        respond(callback, {
            status: "error",
            code: "INVALID_MESSAGE_CONTENT",
            message: "Message content must be text."
        });
        return;
    }
    const trimmedContent = content.trim();
    const validation = validateMessageContentFormat(trimmedContent);
    if (!validation.success) {
        respond(callback, {
            status: "error",
            code: "INVALID_MESSAGE_CONTENT",
            message: validation.message
        });
        return;
    }

    try {
        // Store the DM message to the database
        const result = await storeDirectTextMessage(
            conversationId,
            socket.user.userObjectId,
            trimmedContent
        );
        if (result.kind !== "message") {
            socket.activeDirectConversationId = null;
            await socket.leave(directConversationRoomName(conversationId));
            // Notify the sender of the message that the message was failed to
            // be sent to the DM because they don't have the access to the DM
            socket.emit("directMessageRejectedAccess", { conversationId });
            respond(callback, {
                status: "error",
                code: "DIRECT_CONVERSATION_NOT_FOUND",
                message: "You no longer have access to this conversation."
            });
            return;
        }

        // Construct the message
        const message = {
            messageObjectId: String(result.message._id),
            userId: socket.user.userId,
            username: socket.user.username ?? "Unknown User",
            content: trimmedContent,
            type: "text",
            createdAt: result.message.createdAt
        };
        const data = { conversationId, message };

        // Send the message to the other participant to the socket room for this DM
        socket.to(directConversationRoomName(conversationId))
            .emit("directChatMessageReceived", data);
        // Acknowledge this sender that the message was sent successfully
        respond(callback, {
            status: "success",
            tmpId: typeof tmpId === "string" ? tmpId : null,
            message
        });
    } catch (error) {
        // Handle any other errors occurred
        console.error("Failed to handle direct message:", error);
        respond(callback, {
            status: "error",
            code: "DIRECT_MESSAGE_FAILED",
            message: "Could not send this message."
        });
    }
}

// Register DM-relevant socket events
function registerDirectMessageHandlers(socket) {
    socket.on("enterDirectConversation", async (conversationId, callback) => {
        await enterDirectConversation(socket, conversationId, callback);
    });
    socket.on("exitDirectConversation", async (conversationId, callback) => {
        await exitDirectConversation(socket, conversationId, callback);
    });
    socket.on("directChatMessage", async (payload, callback) => {
        await handleDirectChat(socket, payload, callback);
    });
}

export {
    enterDirectConversation,
    exitDirectConversation,
    handleDirectChat,
    registerDirectMessageHandlers
};
