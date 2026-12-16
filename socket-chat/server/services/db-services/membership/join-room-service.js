// join-room-service.js

import { Membership } from "../../../models/membership-model.js";
import { findRoom } from "../room/find-room-service.js";

// Add the user to the given room
async function joinRoom(userObjectId, normalizedRoomCode, role, session = null) {
    try {
        // Check room existence
        const roomQuery = findRoom(normalizedRoomCode).select("_id");
        if (session) roomQuery.session(session);

        const room = await roomQuery;

        if (!room) {
            return {
                success: false,
                reason: "ROOM_NOT_FOUND",
                membership: null
            };
        }

        // Try to fetch an inactive membership
        const membershipQuery = Membership.findOne({
            userObjectId,
            roomObjectId: room._id,
            active: false
        });

        if (session) membershipQuery.session(session);

        const membership = await membershipQuery;

        if (membership) {
            membership.active = true;
            await membership.save({ session });

            console.log("Updated membership");

            return {
                success: true,
                membership
            };
        }

        // Create a new membership
        const [newMembership] = await Membership.create(
            [{
                userObjectId,
                roomObjectId: room._id,
                role,
                active: true
            }],
            session ? { session } : {}
        );

        return {
            success: true,
            membership: newMembership
        };

    } catch (err) {
        if (err.code === 11000) {
            return {
                success: false,
                reason: "ALREADY_IN_ROOM",
                membership: null
            };
        }

        console.error("Failed to join user to room:", err);
        throw err;
    }
}

export { joinRoom };
