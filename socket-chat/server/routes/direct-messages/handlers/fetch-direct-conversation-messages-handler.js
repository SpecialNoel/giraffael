// fetch-direct-conversation-messages-handler.js

import { getPaginatedDirectConversation } from "../../../services/db-services/direct-message/get-paginated-direct-conversation-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";

// Handler the request which fetches messages of a target DM
async function handleFetchDirectConversationMessages(req, res) {
    // Parse conversation id
    const conversationId = req.params.conversationId;
    // Check conversation id format
    if (
        typeof conversationId !== "string" ||
        !/^[a-fA-F0-9]{24}$/.test(conversationId)
    ) {
        return res.status(400).json(
            errorResponse("INVALID_CONVERSATION_ID", "Invalid conversation ID.")
        );
    }

    // Check cursor format, if any
    let cursor = null;
    if (req.query.cursor !== undefined) {
        if (typeof req.query.cursor !== "string") {
            return res.status(400).json(
                errorResponse("INVALID_CURSOR", "Cursor must be valid JSON.")
            );
        }
        try {
            cursor = JSON.parse(req.query.cursor);
        } catch {
            return res.status(400).json(
                errorResponse("INVALID_CURSOR", "Cursor must be valid JSON.")
            );
        }
    }

    try {
        // Retrieve paginated DM messages
        const result = await getPaginatedDirectConversation(
            conversationId,
            req.user.userObjectId,
            cursor
        );

        // Handle DM not found error
        if (result.kind === "not_found") {
            return res.status(404).json(
                errorResponse(
                    "DIRECT_CONVERSATION_NOT_FOUND",
                    "Direct conversation not found."
                )
            );
        }
        // Handle invalid cursor error
        if (result.kind === "invalid_cursor") {
            return res.status(400).json(
                errorResponse("INVALID_CURSOR", "Invalid message cursor.")
            );
        }

        // Response with retrieved paginated DM messages, and updated cursor
        // and hasMore indicator
        return res.status(200).json(
            successResponse(
                {
                    messages: result.messages,
                    nextCursor: result.nextCursor,
                    hasMore: result.hasMore
                },
                "Direct conversation messages fetched."
            )
        );
    } catch (error) {
        // Handle other errors
        console.error("Failed to fetch direct conversation messages:", error);
        return res.status(500).json(
            errorResponse("OTHER", "Failed to fetch direct conversation messages.")
        );
    }
}

export { handleFetchDirectConversationMessages };
