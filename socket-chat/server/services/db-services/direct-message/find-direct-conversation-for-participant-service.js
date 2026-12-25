// find-direct-conversation-for-participant-service.js

import { DirectConversation } from "../../../models/direct-conversation-model.js";

// Checks if the DM exists in the database, and if the target user is one of the participants of this DM
async function findDirectConversationForParticipant(conversationId, userObjectId) {
    return await DirectConversation.findOne({
        _id: conversationId,
        $or: [
            { participantOne: userObjectId },
            { participantTwo: userObjectId }
        ]
    }).select("_id");
}

export { findDirectConversationForParticipant };
