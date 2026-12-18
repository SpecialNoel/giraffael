// socket-events-register.js

import { renderBasicGui, renderMembers } from "../dashboard/room/room-view.js";
import { appendMessage } from "../dashboard/conversation/message-list-renderer.js";
import { storeMessageToState, renderConversation } from "../dashboard/conversation/enter-room-services.js";
import { sendMessage } from "./message/message-services.js";
import { dashboardState, updateRoomState } from "../states/dashboard-state.js";
import { queueToastForNextPage, showToast } from "../../utils/notifications.js";

// Set up socket events
function registerSocketEvents(socket,
                              conversationElement, 
                              membersElement, 
                              emptyMessageElement,
                              membersHeadingElement) {
    // Handle update on active users list upon user joining the room
    socket.on("userJoined", (data) => {
        showToast(data.msg, { type: "info" });
        console.log(`A user has joined room ${data.roomCode}.`);    
        // Update the members field on the dashboard    
        // members is a list of { userId, username }
        renderMembers(membersElement, emptyMessageElement, membersHeadingElement, data.members);
    });

    // Handle update on active users list upon user leaving the room
    socket.on("userLeft", (data) => {
        showToast(data.msg, { type: "info" });
        console.log(`A user has left room ${data.roomCode}.`);
        // Update the members field on the dashboard    
        // members is a list of { userId, username }
        renderMembers(membersElement, emptyMessageElement, membersHeadingElement, data.members);
    });

    // Handle user enter room event
    socket.on("userEntered", async (data) => {
        // Ignore this received response (data) if the room code in it is stale/old
        if (data.roomInfo.roomCode !== dashboardState.pendingRoomCode) {
            // Render only the basics (room name, room code, user id) to the dashboard
            await renderBasicGui();
            return;
        }

        // Update Dashboard page upon enter room success
        dashboardState.currentRoom = data.roomInfo;
        updateRoomState(data.roomInfo.roomCode, {
            members: data.members,
            messages: [...[], ...data.messages],
            cursor: data.nextCursor,
            hasMore: data.hasMore        
        }); // update the state for next message-fetching
        await renderBasicGui();
        renderMembers(membersElement, emptyMessageElement, membersHeadingElement, data.members);
        await renderConversation(conversationElement, data.messages);
    });

    // Handle user exit room event
    socket.on("userExited", (data) => {
        console.log("Members: ", data.members);
    });

    // Handle client socket receiving chat text messages sent by connected clients
    socket.on("chatMessageReceived", (data) => {
        const username = data.senderUsername;
        const content = data.content;
        const message = { username, content };
        // Update the messages list of the room in the dashboard state
        storeMessageToState(data.roomCode, message);
        // Update the conversation element by appending the received message to it
        appendMessage(conversationElement, content, username);
    });

    // Handle user sending a message without being inside a room first
    socket.on("messageRejectedNoActiveRoom", () => {
        showToast("You are not currently inside a room.", { type: "error" });
    });

    // Handle user no longer being a member of the room
    socket.on("messageRejectedNotRoomMember", () => {
        queueToastForNextPage("You no longer have access to this room.", "error");
        // Return to the dashboard
        window.location.href = "/dashboard";
    });

    // Handler user entering a room with a wrong room code
    socket.on("enterRoomFailureInvalidRoomCodeFormat", (message) => {
        showToast(message, { type: "error" });
    });

    // Handler user entering a room without them being a participant of the room first
    socket.on("enterRoomFailureNotMemberOfRoom", (message) => {
        showToast(message, { type: "error" });
    });

    // Handle invalid pagination cursor
    socket.on("enterRoomFailureInvalidCursor", (data) => {
        console.error("Invalid pagination cursor:", data);
        // Allow the user to attempt entering this room again
        if (dashboardState.pendingRoomCode === data.roomCode) dashboardState.pendingRoomCode = null;
        showToast("Could not retrieve the conversation. Please try again.", { type: "error" });
    });

    // Handle unexpected server errors during room entry
    socket.on("enterRoomFailureServerError", (data) => {
        console.error("Room entry failed:", data);
        if (dashboardState.pendingRoomCode) dashboardState.pendingRoomCode = null;
        showToast(data.msg, { type: "error" });
    });

    // Handle room access revocation
    socket.on("roomAccessRevoked", (data) => {
        console.log(`Socket removed from room ${data.roomCode}`);
        queueToastForNextPage(data.msg, "error");
        // Return to the dashboard
        window.location.href = "/dashboard";
    });

    // Handle room deletion event
    socket.on("roomDeleted", (data) => {
        console.log(`Room ${data.roomCode} has been deleted.`)        
        queueToastForNextPage(data.msg, "error");
        // Return to the dashboard
        window.location.href = "/dashboard";
    });
}

// Start socket communication with server with the created socket by setting up the socket events
function initializeSocketEvents(socket) {
    const messageForm = document.getElementById("message-form");
    const inputElement = document.getElementById("message-input");
    const conversationElement = document.getElementById("conversation");
    const membersElement = document.getElementById("members");
    const emptyMessageElement = document.getElementById("emptyMessage");
    const membersHeadingElement = document.getElementById("membersHeading");

    // Upon receiving form submission, send the input message (if any) to the server
    messageForm.addEventListener("submit", (e) => {
        // Prevent web page reloading upon form submission
        e.preventDefault();

        // Send the input message to server (for which server will then relay to other active users in the room)
        sendMessage(
            socket,
            conversationElement,
            inputElement
        );
    });

    // Set up socket events
    registerSocketEvents(socket,
                         conversationElement, 
                         membersElement, 
                         emptyMessageElement, 
                         membersHeadingElement);
}

export { initializeSocketEvents };