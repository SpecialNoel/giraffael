// direct-messages-routes.js

import express from "express";
import { authenticateHTTP } from "../../middleware/authenticate-http.js";
import { handleGetOrCreateDirectConversation } from "./handlers/get-or-create-direct-conversation-handler.js";
import { handleFetchDirectConversations } from "./handlers/fetch-direct-conversations-handler.js";
import { handleFetchDirectConversationMessages } from "./handlers/fetch-direct-conversation-messages-handler.js";

const router = express.Router();

// Handle the request which fetches the user's all existing DM summaries
router.get("/", authenticateHTTP, async (req, res) => {
    return await handleFetchDirectConversations(req, res);
});

// Handle the request which fetches messages of the target DM
router.get("/:conversationId/messages", authenticateHTTP, async (req, res) => {
    return await handleFetchDirectConversationMessages(req, res);
});

// Handle the request which fetches or creates a DM between the two users
router.post("/", authenticateHTTP, async (req, res) => {
    return await handleGetOrCreateDirectConversation(req, res);
});

export { router };
