// fetch-public-user-handler.js

import { fetchPublicUserById } from "../../../services/db-services/user/fetch-public-user-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";

async function handleFetchPublicUser(req, res) {
    const userId = typeof req.params.userId === "string" ? req.params.userId.trim() : "";
    if (!userId) {
        return res.status(400).json(
            errorResponse("INVALID_USER_ID_FORMAT", "A user ID is required.")
        );
    }

    try {
        const user = await fetchPublicUserById(userId);
        if (!user) {
            return res.status(404).json(
                errorResponse("USER_NOT_FOUND", "No user was found with that ID.")
            );
        }

        return res.status(200).json(
            successResponse(user, "User found.")
        );
    } catch (err) {
        console.error("Failed to look up public user:", err);
        return res.status(500).json(
            errorResponse("OTHER", "Failed to look up user.")
        );
    }
}

export { handleFetchPublicUser };
