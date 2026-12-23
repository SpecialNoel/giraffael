// fetch-direct-conversations-handler.js

import { getDirectConversationSummaries } from "../../../services/db-services/direct-message/get-direct-conversation-summaries-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";

// Handles the request which fetches the user's all existing DM summaries
async function handleFetchDirectConversations(req, res) {
    try {
        const conversations = await getDirectConversationSummaries(
            req.user.userObjectId
        );

        return res.status(200).json(
            successResponse({ conversations }, "Direct conversations fetched.")
        );
    } catch (error) {
        console.error("Failed to fetch direct conversations:", error);
        return res.status(500).json(
            errorResponse("OTHER", "Failed to fetch direct conversations.")
        );
    }
}

export { handleFetchDirectConversations };
