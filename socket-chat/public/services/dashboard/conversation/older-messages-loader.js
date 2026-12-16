// older-messages-loader.js

import { getCurrentRoomState, updateRoomState } from "../../states/dashboard-state.js";
import { parseResponse } from "../../../utils/api.js";
import { fetchOlderMessages } from "../room/room-api.js";
import { getRoomCodeFromUrl } from "./room-url.js";

// Fetch some older messages of the conversation
async function getOlderMessages() {
    async function fetchOlderMessagesHelper(roomCode, state) {
        // Fetch older messages
        const result = await parseResponse(await fetchOlderMessages(roomCode, state.cursor));
        // Update the mapping
        updateRoomState(roomCode, {
            messages: [...result.data.messages, ...state.messages], // here we prepend new messages to existing messages
            cursor: result.data.nextCursor,
            hasMore: result.data.hasMore,
        });
        return result.data.messages;
    }

    // Get the corresponding existing room state, if any
    const roomCode = getRoomCodeFromUrl();
    if (!roomCode) throw Error("User trying to get older messages with empty room code");

    const state = getCurrentRoomState(roomCode);
    if (!state) {
        console.log("Failed to fetch older messages due to state being null");
        return null;
    }
    if (!state.hasMore) {
        console.log("No older messages to load");
        return null;
    }

    // Fetch older messages
    const messages = await fetchOlderMessagesHelper(roomCode, state);
    return messages;
}

export {
    getOlderMessages
};