// chat-handler.js

import { broadcastChatMessage } from "../emitters/room-broadcaster.js";
import { storeTextMessage } from "../../db-services/message/store-message-service.js";

import { validateMessageContentFormat } from "../../../../shared/validation/message-content-format-validator.js";

async function handleChat(socket, tmpId, content, callback) {
    // Handle the chat message event
    try {
        // If somehow the server received a message the user sent while the user is not currently inside a room,
        // abandon the received message
        if (!socket.activeRoomCode) {
            console.log("Received a message from user while they are not inside a room yet");
            // Alert the user that they are currently not in a room
            socket.emit("messageRejectedNoActiveRoom");
            callback({
                status: "error", // return "error" (i.e. not success) back to client
                message: "Invalid message due to sender not in a room yet"
            });       
            return;
        }

        // Validate input format
        if (typeof content !== "string" || !userId.trim()) {
            callback({
                status: "error",
                message: "Invalid message content format"
            });
            return;
        }
        const trimmedContent = content.trim();
        const messageContentValidnessResult = validateMessageContentFormat(trimmedContent);
        if (!messageContentValidnessResult.success) {
            callback({
                status: "error",
                message: messageContentValidnessResult.message
            });  
            return;          
        }

        console.log(`Received a message from SocketID: ${socket.id}`);

        // Store the chat message to the database
        const message = await storeTextMessage(socket.activeRoomCode, 
                                               socket.user.userObjectId, 
                                               trimmedContent,
                                               "text");

        // Notify the room about the message
        broadcastChatMessage(socket, socket.activeRoomCode, tmpId, trimmedContent);

        // The callback function will be called to mark the acknowledgement from server on this event
        callback({
            status: "success", // return "success" back to client to make them update the status of the message
            tmpId, // piggyback the tmpId received from client
            message
        });
    } catch (err) {
        callback({
            status: "error" // return "error" (i.e. not success) back to client
        });        
    }
};

export { handleChat };