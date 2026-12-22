// get-or-create-direct-conversation-service.js

import { DirectConversation } from "../../../models/direct-conversation-model.js";
import { User } from "../../../models/user-model.js";

// Find or create a DM between the two users
async function getOrCreateDirectConversation(currentUserObjectId, targetUserId) {
    try {
        // Try fetching the document of the target user
        const targetUser = await User.findOne({ userId: targetUserId })
            .select("_id userId username");
        if (!targetUser) return { kind: "not_found" };

        if (String(currentUserObjectId) === String(targetUser._id)) {
            return { kind: "self" };
        }

        // Construct a pair of participants for this DM
        const [participantOne, participantTwo] = [
            String(currentUserObjectId),
            String(targetUser._id)
        ].sort();
        const participants = { participantOne, participantTwo };

        let conversation;
        try {
            // Try finding an existing DM of this participant pair,
            // Create a new DM if it does not exist yet
            conversation = await DirectConversation.findOneAndUpdate(
                participants,
                { $setOnInsert: participants },
                { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
            );
        } catch (error) {
            // Throw error if the error is not a key-duplication error
            // The key-duplication error occurs when two users send requests 
            // to create the same direct conversation at nearly the same time. 
            if (error.code !== 11000) throw error;

            // Try finding the existing DM of this participant pair again
            conversation = await DirectConversation.findOne(participants);
            if (!conversation) throw error;
        }

        return {
            kind: "conversation",
            conversationId: String(conversation._id),
            participant: {
                userId: targetUser.userId,
                username: targetUser.username ?? null
            }
        };
    } catch (error) {
        console.error("Failed to get or create direct conversation:", error);
        throw error;
    }
}

export { getOrCreateDirectConversation };
