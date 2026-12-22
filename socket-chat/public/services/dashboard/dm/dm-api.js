import { apiFetch } from "../../../utils/api.js";

async function fetchPublicUserById(userId) {
    return await apiFetch(`/users/${encodeURIComponent(userId)}`);
}

async function createDirectConversation(userId) {
    return await apiFetch("/dms", {
        method: "POST",
        body: JSON.stringify({ userId })
    });
}

export { createDirectConversation, fetchPublicUserById };
