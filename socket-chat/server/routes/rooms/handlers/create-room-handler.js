// create-room-handler.js

import { createRoom } from "../../../services/db-services/room/create-room-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";
import { handleRoomMembershipAdded } from "./join-room-handler.js";

import { validateRoomNameFormat } from "../../../../shared/validation/room-name-format-validator.js";

async function handleCreateRoom(req, res, io) {
    try {
        // Receive room name and creator info
        const { roomName } = req.body;
        const userObjectId = req.user.userObjectId;
        if (typeof roomName !== "string" || !roomName.trim()) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_ROOM_NAME_FORMAT",
                    "Invalid room name format"
                )
            );  
        }
        const normalizedRoomName = roomName.trim();

        // Validate input format
        const roomNameFormatValidnessResult = validateRoomNameFormat(normalizedRoomName);
        if (!roomNameFormatValidnessResult.success) {
            return res.status(400).json(
                errorResponse(
                    "INVALID_ROOM_NAME_FORMAT",
                    roomNameFormatValidnessResult.message
                )
            );        
        }

        // Create room and creator membership atomically
        const room = await createRoom(normalizedRoomName, userObjectId);

        await handleRoomMembershipAdded(io, room.roomCode);

        // Retrieve necessary info about this new room
        const roomInfo = {
            roomName: room.roomName, 
            roomCode: room.roomCode 
        };

        // Create-room success
        return res.status(200).json(
            successResponse(
                {
                    roomInfo,
                    role: "creator"
                },
                "Create room success"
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

export { handleCreateRoom };