// fetch-older-messages-handler.js

import { getPaginatedConversation } from "../../../services/db-services/message/get-paginated-conversation-service.js";
import { hasRoleByRoomCode } from "../../../services/db-services/membership/has-role-by-room-code-service.js";
import { successResponse, errorResponse } from "../../../utils/api-response.js";

import { validateRoomCodeFormat } from "../../../../shared/validation/room-code-format-validator.js";

async function handleFetchOlderMessages(req, res) {
    try {
        // Retrieve room code of the requesting room
        const roomCode = req.params.roomCode;
        const userObjectId = req.user.userObjectId
        const { cursor: serializedCursor } = req.query;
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

        // Parse cursor
        let cursor = null;
        if (serializedCursor !== undefined) {
            try {
                cursor = JSON.parse(serializedCursor);
            } catch {
                return res.status(400).json(
                    errorResponse(
                        "INVALID_CURSOR",
                        "Cursor must be valid JSON"
                    )
                );
            }
        }

        // Check whether the user is a participant of the room
        if (!await hasRoleByRoomCode(userObjectId, normalizedRoomCode, "participant")) {
            return res.status(403).json(
                errorResponse(
                    "NOT_MEMBER_OF_ROOM",
                    "Failed to fetch older messages due to not being a participant of the room"
                )
            );
        }

        // Fetch the next paginated conversation
        const result = await getPaginatedConversation(normalizedRoomCode, cursor);
        if (!result.success) {
            return res.status(result.statusCode).json(
                errorResponse(
                    "FETCH_MESSAGES_FAILED",
                    result.message
                )
            );
        }
        
        return res.status(200).json(
            successResponse(
                {
                    messages: result.messages,
                    nextCursor: result.nextCursor,
                    hasMore: result.hasMore      
                },
                "Fetch more messages success"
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

export { handleFetchOlderMessages };