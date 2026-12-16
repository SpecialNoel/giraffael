// create-room-service.js

import mongoose from "mongoose";
import { User } from "../../../models/user-model.js";
import { Room } from "../../../models/room-model.js";
import { generateIdentifier } from "../../../utils/id-generator.js";
import { joinRoom } from "../membership/join-room-service.js";

// Create a new room with its creator membership atomically
async function createRoom(normalizedRoomName, userObjectId) {
    const session = await mongoose.startSession();

    try {
        let room;

        await session.withTransaction(async () => {
            // Check if the creator exists
            const user = await User.findById(userObjectId).session(session);
            if (!user) throw new Error("Creator not found");

            // Create room, retrying duplicate roomCode errors
            room = null;
            while (!room) {
                try {
                    [room] = await Room.create(
                        [{
                            roomCode: generateIdentifier(),
                            roomName: normalizedRoomName
                        }],
                        { session }
                    );
                } catch (err) {
                    if (err.code === 11000) continue;
                    throw err;
                }
            }

            // Create creator membership within the same transaction
            const joinRoomResult = await joinRoom(
                userObjectId,
                room.roomCode,
                "creator",
                session
            );

            if (!joinRoomResult.success) {
                const error = new Error(
                    joinRoomResult.reason === "ALREADY_IN_ROOM"
                        ? "Creator already has an active membership"
                        : "Failed to create creator membership"
                );
                error.code = joinRoomResult.reason;
                throw error;
            }
        });

        console.log("Room and creator membership created successfully");
        return room;
    } catch (err) {
        console.error("Failed to create room:", err);
        throw err;
    } finally {
        await session.endSession();
    }
}

export { createRoom };