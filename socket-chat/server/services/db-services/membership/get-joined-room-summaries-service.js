// get-joined-room-summaries-service.js

import { Membership } from "../../../models/membership-model.js";

// Retrieve necessary information of rooms the user has joined
async function getJoinedRoomSummaries(userObjectId) {
    try {
        const memberships = await Membership.find({
            userObjectId,
            active: true
        })
        .populate({
            path: "roomObjectId", // focusing on the room documents
            match: { deleted: false }, // mark soft-deleted rooms as null
            select: "roomName roomCode" // get needed room information
        });

        return memberships
            .filter(membership => membership.roomObjectId) // filter out soft-deleted rooms
            .map(membership => ({ // formatting the information as a list of key-value pairs
                roomName: membership.roomObjectId.roomName,
                roomCode: membership.roomObjectId.roomCode,
                role: membership.role
            }));
    } catch (err) {
        console.error("Failed to get information of rooms joined by user:", err);
        throw err;
    }
}

export { getJoinedRoomSummaries };