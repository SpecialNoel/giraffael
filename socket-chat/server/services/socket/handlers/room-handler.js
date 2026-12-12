// room-handler.js

import { getMembersInRoom } from "../../db-services/membership/get-members-in-room-service.js";
import { hasRoleByRoomCode } from "../../db-services/membership/has-role-by-room-code-service.js";
import { getPaginatedConversation } from "../../db-services/message/get-paginated-conversation-service.js";
import { getRoomInfo } from "../../db-services/room/get-room-info-service.js";

import { validateRoomCodeFormat } from "../../../../shared/validation/room-code-format-validator.js";

async function registerEnterRoomHandler(socket, roomCode, cursor, shouldFetchConversation=true) {
    try {
        // Validate input format (cursor will be validated later)
        if (typeof roomCode !== "string" || !roomCode.trim()) {
            socket.emit("enterRoomFailureInvalidRoomCodeFormat", "Invalid room code.");
            return;
        }
        const normalizedRoomCode = roomCode.trim();
        const roomCodeFormatValidnessResult = validateRoomCodeFormat(normalizedRoomCode);
        if (!roomCodeFormatValidnessResult.success) {
            socket.emit("enterRoomFailureInvalidRoomCodeFormat", roomCodeFormatValidnessResult.message);
            return;
        }

        // Check whether the user is a participant of the room
        if (!await hasRoleByRoomCode(socket.user.userObjectId, normalizedRoomCode, "participant")) {
            socket.emit("enterRoomFailureNotMemberOfRoom", "Failed to enter room: not a member of this room.");
            return;
        }

        // If the client already has cached conversation data,
        // switch Socket.IO rooms without fetching the conversation again.
        if (!shouldFetchConversation) {
            if (socket.activeRoomCode !== normalizedRoomCode) {
                if (socket.activeRoomCode) await socket.leave(socket.activeRoomCode);
                
                await socket.join(normalizedRoomCode);
                socket.activeRoomCode = normalizedRoomCode;
            }
            console.log(`Socket ${socket.id} switched to room ${normalizedRoomCode} (cached)`);
            return;
        }

        // Fetch users with active membership and conversation of the room, before entering the room
        const conversationResponse = await getPaginatedConversation(normalizedRoomCode, cursor);
        if (!conversationResponse.success) {
            socket.emit("enterRoomFailureInvalidCursor", {
                roomCode: normalizedRoomCode,
                message: conversationResponse.message
            });
            return;        
        }

        // Fetch room members and room information
        const members = await getMembersInRoom(normalizedRoomCode);
        const roomInfo = await getRoomInfo(normalizedRoomCode);

        // Switch Socket.IO room only after successful validation and retrieval
        if (socket.activeRoomCode !== normalizedRoomCode) {
            if (socket.activeRoomCode) await socket.leave(socket.activeRoomCode);

            await socket.join(normalizedRoomCode);
            socket.activeRoomCode = normalizedRoomCode;
        }

        // Prepare conversation response
        const data = {
            members,
            messages: conversationResponse.messages,
            nextCursor: conversationResponse.nextCursor,
            hasMore: conversationResponse.hasMore,
            roomInfo
        }

        // Notify the client about successful room entry
        socket.emit("userEntered", data);
    } catch (err) {
        console.error("Failed to enter room:", err);

        socket.emit("enterRoomFailureServerError", {
            msg: "Unable to enter room. Please try again."
        });    
    }
}

async function registerExitRoomHandler(socket, roomCode) {
    console.log(`User ${socket.user.userId} exited room`);
}

export { registerEnterRoomHandler,
         registerExitRoomHandler };