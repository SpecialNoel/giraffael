import { apiFetch } from "../../../utils/api.js";

async function fetchPublicUserById(userId) {
    return await apiFetch(`/users/${encodeURIComponent(userId)}`);
}

export { fetchPublicUserById };
