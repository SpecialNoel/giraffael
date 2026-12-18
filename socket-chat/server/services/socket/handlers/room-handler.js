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

async function registerExitRoomHandler(socket, roomCode, callback) {
    // A function which reports result back to the callback function on client side
    const respond = (result) => {
        if (typeof callback === "function") callback(result);
    };

    const activeRoomCode = socket.activeRoomCode;
    // Report exit-room success back to client if they are not in a room yet
    if (!activeRoomCode) {
        respond({ status: "success", roomCode: null });
        return;
    }

    // Reject this request due to mismatch in room code
    if (typeof roomCode !== "string" || roomCode.trim() !== activeRoomCode) {
        respond({
            status: "error",
            message: "Requested room is not active on this connection."
        });
        return;
    }

    try {
        // Server exits only this socket from the room; no other tabs or sockets are affected
        await socket.leave(activeRoomCode);
        socket.activeRoomCode = null;
        console.log(`User ${socket.user.userId} exited room ${activeRoomCode}`);
        respond({ status: "success", roomCode: activeRoomCode });
    } catch (err) {
        console.error(`Failed to exit room ${activeRoomCode}:`, err);
        respond({
            status: "error",
            message: "Unable to exit the current room."
        });
    }
}

export { registerEnterRoomHandler,
         registerExitRoomHandler };