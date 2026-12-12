// leave-room-handler.js

import { leaveRoom } from "../../../services/db-services/membership/leave-room-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";
import { getMembersInRoom } from "../../../services/db-services/membership/get-members-in-room-service.js"
import { broadcastUserLeft } from "../../../services/socket/emitters/room-broadcaster.js";

import { validateRoomCodeFormat } from "../../../../shared/validation/room-code-format-validator.js";

// Remove all of a user's active socket connections from a room
function evictUserSocketsFromRoom(io, userObjectId, roomCode) {
    const connectedSockets = io.of("/").sockets;
    for (const socket of connectedSockets.values()) {
        // Only target sockets belonging to the user who left
        if (String(socket.user?.userObjectId) !== String(userObjectId)) continue;

        // Skip sockets that aren't connected to the target room
        if (socket.activeRoomCode !== roomCode && !socket.rooms.has(roomCode)) continue;

        // Notify the client that access has been revoked
        socket.emit("roomAccessRevoked", {roomCode, msg: "You have left this room."});

        // Remove the socket from the Socket.IO room
        socket.leave(roomCode);

        // Clear the socket's active room state
        if (socket.activeRoomCode === roomCode) socket.activeRoomCode = null;
        console.log(`Evicted socket ${socket.id} from room ${roomCode}`);
    }
}

async function handleLeaveRoom(req, res, io) {
    try {
        // Receive room code and user info
        const { roomCode } = req.body;
        const userObjectId = req.user.userObjectId;
        if (typeof roomCode !== "string" || !roomCode.trim()) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_ROOM_CODE_FORMAT",
                    "Invalid room code format"
                )
            );  
        }
        const normalizedRoomCode = roomCode.trim();

        // Validate input format
        const roomCodeFormatValidnessResult = validateRoomCodeFormat(normalizedRoomCode);
        if (!roomCodeFormatValidnessResult.success) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_ROOM_CODE_FORMAT",
                    roomCodeFormatValidnessResult.message
                )
            );        
        }

        // Join the room
        const leaveRoomResult = await leaveRoom(userObjectId, normalizedRoomCode);
        
        // Handle join-room failure
        if (!leaveRoomResult.success) {
            switch (leaveRoomResult.reason) {
                case "NOT_IN_ROOM":
                    return res.status(400).json(
                        errorResponse(
                            "NOT_IN_ROOM",
                            "User is not in room yet"
                        )
                    );
                case "ROOM_NOT_FOUND":
                    return res.status(404).json(
                        errorResponse(
                            "ROOM_NOT_FOUND",
                            "Room not found"
                        )
                    );
                default: 
                    return res.status(500).json(
                        errorResponse(
                            "OTHER",
                            "Leave room failure"
                        )
                    );
            }
        }

        // Get every user who remains an active member of the room
        const members = await getMembersInRoom(normalizedRoomCode);

        // Notify users in the room that someone has left
        broadcastUserLeft(io, normalizedRoomCode, members);

        // Evict all existing sockets belonging to the leaving user
        evictUserSocketsFromRoom(io, userObjectId, normalizedRoomCode);

        // Leave-room success
        return res.status(200).json(
            successResponse(
                {
                    normalizedRoomCode
                },
                "Leave room success"
            )
        );
    } catch (err) {
        console.error(err);
        return res.status(500).json(
            errorResponse(
                "OTHER",
                "Internal server error"
            )
        );
    }
}

export { handleLeaveRoom };