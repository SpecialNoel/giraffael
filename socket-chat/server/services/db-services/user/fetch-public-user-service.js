// fetch-public-user-service.js

import { User } from "../../../models/user-model.js";

async function fetchPublicUserById(userId) {
    try {
        const user = await User.findOne({ userId }).select("userId username");
        if (!user) return null;

        return {
            userId: user.userId,
            username: user.username ?? null
        };
    } catch (err) {
        console.error("Failed to fetch public user profile:", err);
        throw err;
    }
}

export { fetchPublicUserById };
