// get-direct-conversation-summaries-service.js

import { DirectConversation } from "../../../models/direct-conversation-model.js";

// Retrieve the summaries of the user's all existing DM summaries
async function getDirectConversationSummaries(userObjectId) {
    try {
        // Retrieve and sort the user's all existing DMs
        const conversations = await DirectConversation.find({
            $or: [
                { participantOne: userObjectId },
                { participantTwo: userObjectId }
            ]
        })
            .sort({ updatedAt: -1, _id: -1 })
            .populate("participantOne", "userId username")
            .populate("participantTwo", "userId username");

        // Transform the conversations query results into a 
        // simplified array containing the conversation ID and 
        // the other participant's information.
        return conversations
            .map((conversation) => {
                const participantOne = conversation.participantOne;
                const participantTwo = conversation.participantTwo;
                const otherParticipant = String(participantOne?._id) === String(userObjectId)
                    ? participantTwo
                    : participantOne;

                if (!otherParticipant) return null;

                return {
                    conversationId: String(conversation._id),
                    participant: {
                        userId: otherParticipant.userId,
                        username: otherParticipant.username ?? null
                    }
                };
            })
            .filter(Boolean); // remove invalid results
    } catch (error) {
        console.error("Failed to retrieve direct conversation summaries:", error);
        throw error;
    }
}

export { getDirectConversationSummaries };
