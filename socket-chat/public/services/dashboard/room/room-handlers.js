// room-handlers.js

import { getCachedMessages, getCachedMembers } from "../conversation/enter-room-services.js";
import { parseResponse } from "../../../utils/api.js";
import { createRoom, deleteRoom, joinRoom, leaveRoom } from "./room-api.js";
import { enterRoom } from "./room-navigation.js";
import { renderBasicGui, appendRoomToRoomsContainer, updateRoomCodeInURL } from "./room-view.js";
import { renderMembers } from "./room-view.js";
import { dashboardState } from "../../states/dashboard-state.js";
import { renderOlderMessages } from "../conversation/message-list-renderer.js";
import { queueToastForNextPage, showToast } from "../../../utils/notifications.js";
import { exitActiveDirectConversation } from "../dm/dm-controller.js";

// Set up the enter-room logic
async function handleEnterRoom(socket, roomBtn) {
    const roomCode = roomBtn.dataset.roomCode; // dataset.roomCode is dynamically parsed from "data-room-code" attribute in html
    console.log("Clicked enter room:", roomCode);
    // Exit the current active DM and switch to the room-chat view, upon entering a room
    exitActiveDirectConversation(socket);

    // Prevent the user from entering the same room
    if (dashboardState.pendingRoomCode === roomCode) return;

    // Update the pending room code recorded in dashboard states
    dashboardState.pendingRoomCode = roomCode;

    // Modify the url to reflect user entering this room without refreshing the page
    updateRoomCodeInURL(roomCode);

    // Check if there are any cached messages (which were fetched and loaded prior to the user re-entering the room)
    const cachedMessages = getCachedMessages(roomCode);
    if (cachedMessages) {
        // Switch the Socket.IO room without fetching conversation data again
        enterRoom(socket, roomCode, false);

        // If there are cached messages existed, update the dashboard with information stored inside dashboard state
        const conversationElement = document.getElementById("conversation");
        const membersElement = document.getElementById("members");
        const emptyMessageElement = document.getElementById("emptyMessage");
        const membersHeadingElement = document.getElementById("membersHeading");

        // Empty the current conversation first
        conversationElement.innerHTML = "";

        await renderBasicGui();
        const members = getCachedMembers(roomCode);
        renderMembers(membersElement, emptyMessageElement, membersHeadingElement, members);
        renderOlderMessages(conversationElement, cachedMessages);
        console.log("Rendered cached messages");
        return;
    } else {
        // Otherwise, send request to server to fetch the initial messages, store them into dashboard state, and update the dashboard accordingly
        console.log("No cached messages found");

        // Fire an "enter room" socket event to server
        // Room info will then be retrieved and updated to Dashboard page via socket events
        enterRoom(socket, roomCode, true);
    }
}

// Set up the leave-room logic
async function handleLeaveRoom(leaveBtn, roomRow) {
    const roomCode = leaveBtn.dataset.roomCode;
    console.log("Clicked leave room:", roomCode);

    // Send roomCode to server, then retrieve result contained in response from server
    const response = await leaveRoom(roomCode);
    const result = await parseResponse(response);
    if (!result.success) {
        showToast("Could not leave the room.", { type: "error" });
        return;
    }

    // Remove the roomBtn-leaveBtn pair from the rooms container
    roomRow.remove();

    queueToastForNextPage("You left the room.", "success");
    window.location.href = "/dashboard";
}

// Set up the delete-room logic
async function handleDeleteRoom(deleteBtn, roomRow) {
    const roomCode = deleteBtn.dataset.roomCode;
    console.log("Clicked delete room:", roomCode);

    // Send roomCode to server, then retrieve result contained in response from server
    const result = await parseResponse(await deleteRoom(roomCode));
    if (!result.success) {
        showToast("Could not delete the room.", { type: "error" });
        return;
    }

    // Remove the roomBtn-leaveBtn pair from the rooms container
    roomRow.remove();

    queueToastForNextPage("Room deleted.", "success");
    window.location.href = "/dashboard";
}

// Set up the create-room logic
function handleCreateRoom() {
    const createRoomBtn = document.querySelector(".create-btn");
    const createRoomDialog = document.getElementById("create-room-dialog");
    const createRoomForm = document.getElementById("create-room-form");
    const roomNameInput = document.getElementById("roomNameInCreateRoom");
    const cancelCreateRoomBtn = document.querySelector(".cancel-create-room-btn");

    createRoomBtn.addEventListener("click", () => {
        createRoomDialog.showModal();
        roomNameInput.focus();
    });

    cancelCreateRoomBtn.addEventListener("click", () => {
        createRoomDialog.close();
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        try {
            const roomName = roomNameInput.value.trim();
            if (!roomName) {
                showToast("Please enter a room name.", { type: "error" });
                return;
            }

            const result = await parseResponse(await createRoom(roomName));
            if (!result.success) {
                showToast("Could not create the room.", { type: "error" });
                return;
            }
            
            // Render the rooms container by appending the new room to the list
            const containerDiv = document.getElementById("rooms-container");
            appendRoomToRoomsContainer(containerDiv, result.data.roomInfo, result.data.role);

            createRoomForm.reset();
            createRoomDialog.close();
            showToast("Room created.", { type: "success" });
        } catch (err) {
            console.error(err);
            showToast("Could not create the room. Please try again.", { type: "error" });
        }
    };

    createRoomForm.addEventListener("submit", handleSubmit);
}

// Set up the join-room logic
function handleJoinRoom() {
    const joinRoomBtn = document.querySelector(".join-btn");
    const joinRoomDialog = document.getElementById("join-room-dialog");
    const joinRoomForm = document.getElementById("join-room-form");
    const roomCodeInput = document.getElementById("roomCodeInJoinRoom");
    const cancelJoinRoomBtn = document.querySelector(".cancel-join-room-btn");

    joinRoomBtn.addEventListener("click", () => {
        joinRoomDialog.showModal();
        roomCodeInput.focus();
    });

    cancelJoinRoomBtn.addEventListener("click", () => {
        joinRoomDialog.close();
    });

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        try {
            const roomCode = roomCodeInput.value.trim();
            if (!roomCode) {
                showToast("Please enter the room code.", { type: "error" });
                return;
            }

            const result = await parseResponse(await joinRoom(roomCode));
            if (!result.success) {
                showToast("Could not join the room.", { type: "error" });
                return;
            }

            // Render the rooms container by appending the new room to the list
            const containerDiv = document.getElementById("rooms-container");
            appendRoomToRoomsContainer(containerDiv, result.data.roomInfo, result.data.role);

            joinRoomForm.reset();
            joinRoomDialog.close();
            showToast("Room joined.", { type: "success" });
        } catch (err) {
            // Print error message to client side in case something unexpected occurred during this process
            switch (err.code) {
                case "ALREADY_IN_ROOM":
                    showToast("You have already joined this room.", { type: "info" });
                    break;

                default:
                    console.error(err);
                    showToast("Could not join the room. Please try again.", { type: "error" });
            }   
        }
    };

    joinRoomForm.addEventListener("submit", handleSubmit);
}

export { 
    handleEnterRoom,   
    handleLeaveRoom, 
    handleDeleteRoom,
    handleCreateRoom,
    handleJoinRoom
};