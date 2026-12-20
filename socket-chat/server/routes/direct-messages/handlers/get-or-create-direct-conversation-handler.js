// get-or-create-direct-conversation-handler.js

import { getOrCreateDirectConversation } from "../../../services/db-services/direct-message/get-or-create-direct-conversation-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";

// Handle the request which fetches or creates a DM between the two users
async function handleGetOrCreateDirectConversation(req, res) {
    const targetUserId = typeof req.body?.userId === "string"
        ? req.body.userId.trim()
        : "";
    // Handle the error where the target user's ID is invalid
    if (!targetUserId) {
        return res.status(400).json(
            errorResponse("INVALID_USER_ID_FORMAT", "A user ID is required.")
        );
    }

    try {
        // Find or create a DM between the two users
        const result = await getOrCreateDirectConversation(
            req.user.userObjectId,
            targetUserId
        );

        // Handle the error where the target user was not found
        if (result.kind === "not_found") {
            return res.status(404).json(
                errorResponse("USER_NOT_FOUND", "No user was found with that ID.")
            );
        }

        // Handler the error where the user wants to DM themselves
        if (result.kind === "self") {
            return res.status(400).json(
                errorResponse("SELF_DIRECT_MESSAGE", "You cannot start a DM with yourself.")
            );
        }

        // Return to the user, a found or newly-created conversation,
        // along with the participants (user IDs of the two users, in string)
        return res.status(200).json(
            successResponse(
                {
                    conversationId: result.conversationId,
                    participant: result.participant
                },
                "Direct conversation ready."
            )
        );
    } catch (error) {
        console.error("Failed to get or create direct conversation:", error);
        return res.status(500).json(
            errorResponse("OTHER", "Failed to start direct conversation.")
        );
    }
}

export { handleGetOrCreateDirectConversation };
