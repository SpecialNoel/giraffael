// room-handlers.js

import { getCachedMessages, getCachedMembers } from "../conversation/enter-room-services.js";
import { parseResponse } from "../../../utils/api.js";
import { createRoom, deleteRoom, joinRoom, leaveRoom } from "./room-api.js";
import { enterRoom } from "./room-navigation.js";
import { renderBasicGui, appendRoomToRoomsContainer, updateRoomCodeInURL } from "./room-view.js";
import { renderMembers } from "./room-view.js";
import { dashboardState } from "../../states/dashboard-state.js";
import { renderOlderMessages } from "../conversation/message-list-renderer.js";

// Set up the enter-room logic
async function handleEnterRoom(socket, roomBtn) {
    const roomCode = roomBtn.dataset.roomCode; // dataset.roomCode is dynamically parsed from "data-room-code" attribute in html
    console.log("Clicked enter room:", roomCode);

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
        alert("Error in leaving room");
        return;
    }

    // Remove the roomBtn-leaveBtn pair from the rooms container
    roomRow.remove();

    // Redirect the user back to the dashboard
    alert("Successfully left room");
    window.location.href = "/dashboard";
}

// Set up the delete-room logic
async function handleDeleteRoom(deleteBtn, roomRow) {
    const roomCode = deleteBtn.dataset.roomCode;
    console.log("Clicked delete room:", roomCode);

    // Send roomCode to server, then retrieve result contained in response from server
    const result = await parseResponse(await deleteRoom(roomCode));
    if (!result.success) {
        alert("Error in deleting room");
        return;
    }

    // Remove the roomBtn-leaveBtn pair from the rooms container
    roomRow.remove();

    alert("Successfully deleted room");
    window.location.href = "/dashboard";
}

// Set up the create-room logic
function handleCreateRoom() {
    /*
        Submit user inputted room name to server to create a room when clicked
    */
    const createRoomBtn = document.querySelector(".create-btn");

    const handleClick = async (e) => {
        // Prevent the page from refreshing
        e.preventDefault();
        
        try {
            // Retrieve inputted room name
            const roomName = document.querySelector("#roomNameInCreateRoom").value;
            if (!roomName) {
                alert("Please enter a room name");
                return;
            }

            // Send room name to server via HTTP endpoints, 
            // then retrieve result contained in response from server
            const result = await parseResponse(await createRoom(roomName));
            if (!result.success) {
                alert("Error in creating room");
                return;
            }
            
            // Render the rooms container by appending the new room to the list
            const containerDiv = document.getElementById("rooms-container");
            appendRoomToRoomsContainer(containerDiv, result.data.roomInfo, result.data.role);

            // Notify the user about create room success
            alert("Created room successfully.");

            // Clear the room name field
            document.querySelector("#roomNameInCreateRoom").value = "";
        } catch (err) {
            // Print error message to client side in case something unexpected occurred during this process
            console.error(err);
            alert("An unexpected error occurred in handleCreateRoom(). Please try again.");     
            // Clear the room name field 
            document.querySelector("#roomCodeInJoinRoom").value = "";  
        }
    };

    // Add the functionality to create button
    createRoomBtn.addEventListener("click", handleClick);
}

// Set up the join-room logic
function handleJoinRoom() {
    /*
        Submit user inputted room code to server to join a room when clicked
    */
    const joinRoomBtn = document.querySelector(".join-btn");

    const handleClick = async (e) => {
        // Prevent the page from refreshing
        e.preventDefault();
        
        try {
            // Retrieve inputted room code
            const roomCode = document.querySelector("#roomCodeInJoinRoom").value;
            if (!roomCode) {
                alert("Please enter the room code");
                return;
            }

            // Send room code to server via HTTP endpoints,
            // then retrieve result contained in response from server
            const result = await parseResponse(await joinRoom(roomCode));
            if (!result.success) {
                alert("Error in joining room");
                return;
            }

            // Render the rooms container by appending the new room to the list
            const containerDiv = document.getElementById("rooms-container");
            appendRoomToRoomsContainer(containerDiv, result.data.roomInfo, result.data.role);

            // Notify the user about join room success
            alert("Joined room successfully");

            // Clear the room code field
            document.querySelector("#roomCodeInJoinRoom").value = "";
        } catch (err) {
            // Print error message to client side in case something unexpected occurred during this process
            switch (err.code) {
                case "ALREADY_IN_ROOM":
                    alert("You have already joined this room");
                    // Clear the room code field
                    document.querySelector("#roomCodeInJoinRoom").value = "";
                    break;

                default:
                    console.error(err);
                    alert("An unexpected error occurred in handleJoinRoom(). Please try again.");
                    // Clear the room code field
                    document.querySelector("#roomCodeInJoinRoom").value = "";
            }   
        }
    };

    // Add the functionality to join button
    joinRoomBtn.addEventListener("click", handleClick);
}

export { 
    handleEnterRoom,   
    handleLeaveRoom, 
    handleDeleteRoom,
    handleCreateRoom,
    handleJoinRoom
};