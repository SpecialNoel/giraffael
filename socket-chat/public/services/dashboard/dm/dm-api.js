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

// Fetch the user's all existing DMs
async function fetchDirectConversations() {
    return await apiFetch("/dms");
}

export {
    createDirectConversation,
    fetchDirectConversations,
    fetchPublicUserById
};
