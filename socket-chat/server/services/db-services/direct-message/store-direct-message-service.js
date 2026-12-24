// store-direct-message-service.js

import { User } from "../../../models/user-model.js";
import { Message } from "../../../models/message-model.js";
import { DirectConversation } from "../../../models/direct-conversation-model.js";
import { calculateExpiresAt } from "../message/store-message-service.js";
import { MESSAGE_EXPIRATION_TYPE } from "../../../config/constants.js";
import { findDirectConversationForParticipant } from "./find-direct-conversation-for-participant-service.js";

// Store the DM message to the database
async function storeDirectTextMessage(conversationId, userObjectId, content) {
    try {
        // Try fetch the user from the database
        const user = await User.exists({ _id: userObjectId });
        if (!user) return { kind: "sender_not_found" };

        // Check if the DM exists, and if the user is one of the participants of it
        const conversation = await findDirectConversationForParticipant(
            conversationId,
            userObjectId
        );
        if (!conversation) return { kind: "not_found" };

        // Create and store the DM message to the database
        const message = await Message.create({
            directConversation: conversation._id,
            sender: userObjectId,
            content,
            type: "text",
            expiresAt: calculateExpiresAt(MESSAGE_EXPIRATION_TYPE)
        });

        try {
            // Update the DM in database
            const result = await DirectConversation.updateOne(
                { _id: conversation._id },
                { $set: { updatedAt: message.createdAt } }
            );
            if (result.matchedCount === 0) {
                console.error("DM message saved, but its conversation record disappeared.");
            }
        } catch (error) {
            console.error(
                "DM message saved, but conversation activity could not be updated:",
                error
            );
        }

        return { kind: "message", message };
    } catch (error) {
        console.error("Failed to store direct message:", error);
        throw error;
    }
}

export { storeDirectTextMessage };
