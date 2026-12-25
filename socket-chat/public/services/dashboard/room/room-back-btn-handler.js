// room-back-btn-handler.js

import { showToast } from "../../../utils/notifications.js";

// Set up the event listener for the room-back button
function setUpRoomBackBtn(socket) {
    // Get the back button html element
    const backButton = document.querySelector(".room-back-btn");
    if (!backButton) return;

    // Exit the room on this socket before returning to the room list
    backButton.addEventListener("click", () => {
        const roomCode = new URLSearchParams(window.location.search).get("room");
        if (!roomCode) {
            window.location.href = "/dashboard";
            return;
        }

        // Disable the back button to prevent duplicate clicks
        backButton.disabled = true;
        // Send the exit-room socket event to server and wait up to 3 seconds for server acknowledgment
        socket.timeout(3000).emit("exitRoom", roomCode, (error, result) => {
            // Triggers upon error, timeout, or the request was responded by server to be failed
            if (error || result?.status !== "success") {
                console.error("Failed to exit room:", error || result?.message);
                showToast("Could not exit the room. Please try again.", { type: "error" });
                // Re-enable the button for the user to retry
                backButton.disabled = false;
                return;
            }

            // Return the client to the dashboard
            window.location.href = "/dashboard";
        });
    });

    // Hide the button from user's dashboard by default
    backButton.style.display = "none";
}

// Enables the room-back button upon user entering a room 
function enableRoomBackBtn() {
    // Get the back button html element
    const backButton = document.querySelector(".room-back-btn");
    // Render the button on user's dashboard
    backButton.style.display = "block";
}

// Disables the room-back button upon user leaving a room 
function disableRoomBackBtn() {
    // Get the back button html element
    const backButton = document.querySelector(".room-back-btn");
    // Hide the button from user's dashboard
    backButton.style.display = "none";
}

export { 
    setUpRoomBackBtn, 
    enableRoomBackBtn, 
    disableRoomBackBtn 
}