// dm-api.js

import { apiFetch } from "../../../utils/api.js";

// Fetch the target public user by a given user id
async function fetchPublicUserById(userId) {
    return await apiFetch(`/users/${encodeURIComponent(userId)}`);
}

// Create a DM conversation with the target user
async function createDirectConversation(userId) {
    return await apiFetch("/dms", {
        method: "POST",
        body: JSON.stringify({ userId })
    });
}

// Fetch the user's all existing DM summaries
async function fetchDirectConversations() {
    return await apiFetch("/dms");
}

// Fetch the messages of the target DM, with pagination
async function fetchDirectConversationMessages(conversationId, cursor = null) {
    const query = cursor
        ? `?cursor=${encodeURIComponent(JSON.stringify(cursor))}`
        : "";
    return await apiFetch(
        `/dms/${encodeURIComponent(conversationId)}/messages${query}`
    );
}

export {
    createDirectConversation,
    fetchDirectConversationMessages,
    fetchDirectConversations,
    fetchPublicUserById
};
