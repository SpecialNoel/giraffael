// get-username-handler.js

import { fetchUsername } from "../../../services/db-services/user/fetch-username-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";

async function handleGetUsername(req, res) {
    try {
        const userObjectId = req.user.userObjectId;

        // Fetch user username
        const username = await fetchUsername(userObjectId);
        if (username === null) {
            return res.status(404).json(
                errorResponse(
                    "USER_NOT_FOUND",
                    "User not found."
                )
            );           
        }
        if (typeof username !== "string" || !username.trim()) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_USERNAME_FORMAT",
                    "Invalid username format"
                )
            );  
        }

        return res.status(200).json(
            successResponse(
                {
                    username: username.trim()
                },
                "Fetch username success."
            )
        );       
    } catch (err) {
        console.error(err);
        return res.status(500).json(
            errorResponse(
                "OTHER",
                "Failed to fetch username."
            )
        );    
    }
}

export { handleGetUsername };