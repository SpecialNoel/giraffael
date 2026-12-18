// message-services.js

import { generateTemporaryId } from "../../../utils/tmp-id-generator.js";
import { 
    appendMessageToMessageList, 
    markMessageAsFailed, 
    markMessageAsSent 
} from "./message-view.js";
import { getRoomCodeFromUrl } from "../../dashboard/conversation/room-url.js";
import { storeMessageToState } from "../../dashboard/conversation/enter-room-services.js";
import { parseResponse } from "../../../utils/api.js";
import { handleGetUserInfoRequest } from "../../settings/setting-api.js";
import { showToast } from "../../../utils/notifications.js";

// Send the input message to server (for which server will then relay to other active users in the room)
function sendMessage(socket, conversationElement, inputElement) {
    // Stop proceeding if user somehow passed an empty message (as this should be handled by form's "required" attribute already)
    if (!inputElement.value) return;

    const content = inputElement.value;
    const tmpId = generateTemporaryId();

    // Step 1: Append user message directly to the chat list (before receiving server confirmation on storing the message to database)
    appendMessageToMessageList(conversationElement, tmpId, content, "sending");
    inputElement.value = ""; // clear the message input field

    // Step 2: Emit the chat message to server, with a 5-second timeout
    // This reaches the same functionality as "emiWithAck()"
    socket.timeout(5000).emit("chatMessage", { content, tmpId }, async (err, res) => {
        // Step 2.5: Update the message if the message transmission results in failure
        if (err || !res || res.status !== "success") {
            markMessageAsFailed(tmpId);
            console.log("Message transmission failed.");
            showToast(res?.message ?? "Message transmission timed out.", { type: "error" });
            return;
        }

        // Receive server response and update the appended message based on the response
        console.log("res.status:", res.status);

        // Step 3: Update the message with its id piggybacked from server after successfully sent the message
        const usernameResult = await parseResponse(await handleGetUserInfoRequest("username"));
        if (!usernameResult.success) {
            showToast("Could not load your username.", { type: "error" });
            return;
        }
        const username = usernameResult.data.username;
        markMessageAsSent(tmpId, username, content, res.message._id);
        console.log(`Server acknowledgement: ${res.status}`);

        // Step 4: Update the message list in the dashboard state
        const roomCode = getRoomCodeFromUrl();
        const message = { username, content }
        storeMessageToState(roomCode, message);
    });
}

export { sendMessage };