// room-view.js

import { enableRoomBackBtn } from "./room-back-btn-handler.js";
import { parseResponse } from "../../../utils/api.js";
import { handleGetUserInfoRequest } from "../../settings/setting-api.js";
import { getRoomInfo, getRoomsInfo } from "./room-api.js";
import { dashboardState } from "../../states/dashboard-state.js";
import { getRoomCodeFromUrl } from "../conversation/room-url.js";
import { showToast } from "../../../utils/notifications.js";

let activeRoomInfoPanel;
let roomInfoPanelContainer;
let roomInfoPanelHideTimer;
let roomInfoPanelShowFrame;

function clearRoomInfoPanelHideTimer() {
    clearTimeout(roomInfoPanelHideTimer);
    roomInfoPanelHideTimer = null;
}

function scheduleRoomInfoPanelHide(hoverPanel) {
    clearRoomInfoPanelHideTimer();
    roomInfoPanelHideTimer = setTimeout(() => {
        hideRoomInfoPanel(hoverPanel);
    }, 250);
}

function positionActiveRoomInfoPanel() {
    if (!activeRoomInfoPanel) return;

    const { roomBtn, hoverPanel, containerDiv } = activeRoomInfoPanel;
    const roomBounds = roomBtn.getBoundingClientRect();
    const containerBounds = containerDiv.getBoundingClientRect();
    if (roomBounds.bottom <= containerBounds.top || roomBounds.top >= containerBounds.bottom) {
        if (hoverPanel.matches(":popover-open")) {
            hoverPanel.hidePopover();
        }
        activeRoomInfoPanel = null;
        return;
    }

    const panelBounds = hoverPanel.getBoundingClientRect();
    const viewportPadding = 8;
    const gap = 5;
    const belowTop = roomBounds.bottom + gap;
    const aboveTop = roomBounds.top - panelBounds.height - gap;
    const preferredTop = belowTop + panelBounds.height <= window.innerHeight - viewportPadding
        ? belowTop
        : aboveTop;
    const maxTop = Math.max(viewportPadding, window.innerHeight - panelBounds.height - viewportPadding);
    const maxLeft = Math.max(viewportPadding, window.innerWidth - panelBounds.width - viewportPadding);

    hoverPanel.style.top = `${Math.min(Math.max(preferredTop, viewportPadding), maxTop)}px`;
    hoverPanel.style.left = `${Math.min(Math.max(roomBounds.left, viewportPadding), maxLeft)}px`;
}

function showRoomInfoPanel(roomBtn, hoverPanel, containerDiv) {
    clearRoomInfoPanelHideTimer();

    if (activeRoomInfoPanel && activeRoomInfoPanel.hoverPanel !== hoverPanel) {
        if (activeRoomInfoPanel.hoverPanel.matches(":popover-open")) {
            activeRoomInfoPanel.hoverPanel.hidePopover();
        }
    }

    activeRoomInfoPanel = { roomBtn, hoverPanel, containerDiv };
    if (hoverPanel.matches(":popover-open")) {
        positionActiveRoomInfoPanel();
        return;
    }

    cancelAnimationFrame(roomInfoPanelShowFrame);
    roomInfoPanelShowFrame = requestAnimationFrame(() => {
        roomInfoPanelShowFrame = null;
        if (activeRoomInfoPanel?.hoverPanel !== hoverPanel || hoverPanel.matches(":popover-open")) return;

        hoverPanel.showPopover();
        positionActiveRoomInfoPanel();
    });
}

function hideRoomInfoPanel(hoverPanel) {
    clearRoomInfoPanelHideTimer();

    if (activeRoomInfoPanel?.hoverPanel === hoverPanel) {
        activeRoomInfoPanel = null;
        cancelAnimationFrame(roomInfoPanelShowFrame);
        roomInfoPanelShowFrame = null;
    }
    if (hoverPanel.matches(":popover-open")) {
        hoverPanel.hidePopover();
    }
}

function setUpRoomInfoPanelPositioning(containerDiv) {
    if (roomInfoPanelContainer === containerDiv) return;

    roomInfoPanelContainer = containerDiv;
    document.addEventListener("scroll", positionActiveRoomInfoPanel, true);
    window.addEventListener("resize", positionActiveRoomInfoPanel);
}

// Render the room info and user info on Dashboard page UI, after user entering a room
async function renderBasicGui() {
    // Render the back-to-dashboard button, since the user is currently inside a room
    enableRoomBackBtn();

    const userIdResult = await parseResponse(await handleGetUserInfoRequest("user-id"));
    if (!userIdResult.success) {
        showToast("Could not load your user information.", { type: "error" });
        return;
    }
    const userId = userIdResult.data.userId;

    // Fetch room code from the url bar of the user's browser
    const roomCodeFromUrl = getRoomCodeFromUrl();

    /* 
     * Fetch room code and room name of the current room from dashboardState
     * Note that these information should be updated upon user firing an
     * "enter room" event to server when they "enter" the room, and successfully 
     * receiving these information from server 
    */
    let roomCode;
    let roomName;
    
    const currentRoom = dashboardState.currentRoom;
    if (currentRoom && currentRoom.roomCode === roomCodeFromUrl) {
        // There is a record of this <roomCode-roomName> pair in dashboardState
        // Use them directly
        roomCode = roomCodeFromUrl;
        roomName = currentRoom.roomName;
        console.log("Loaded existing room info");
    } else {
        // Fallback: there is no record of the pair in dashboardState
        // Fetch them from the server
        const result = await parseResponse(await getRoomInfo(roomCodeFromUrl)); // roomCode and roomName
        roomCode = result.data.roomInfo.roomCode;
        roomName = result.data.roomInfo.roomName;
        // Record the pair by updating dashboardState
        dashboardState.currentRoom = result.data.roomInfo;
        console.log("Fetched room info from server");
    }

    // Update the public id of this user on Dashboard page UI
    const userIdInChatElement = document.getElementById("userIdInChat");
    if (userIdInChatElement) userIdInChatElement.textContent = `User ID: ${userId}`;

    // Update the code of the room on Dashboard page UI
    const roomCodeInChatElement = document.getElementById("roomCodeInChat");
    if (roomCodeInChatElement) roomCodeInChatElement.textContent = `Room Code: ${roomCode}`;

    // Update the name of the room on Dashboard page UI
    const titleElement = document.getElementById("title");
    if (titleElement)titleElement.textContent = roomName;
}

// Update the rooms container upon modification to the room list (create room, join room, etc.)
function appendRoomToRoomsContainer(containerDiv, roomInfo, role) {
    // A container that wraps around each roomBtn-leaveBtn pair
    const roomRow = document.createElement("div");
    roomRow.className = "room-row";

    // Room button; enter the room when clicked
    const roomBtn = document.createElement("button");
    roomBtn.className = "room-btn";
    roomBtn.dataset.roomCode = roomInfo.roomCode;
    roomBtn.title = "Enter room";
    roomBtn.setAttribute("aria-label", "Enter room");

    const roomName = document.createElement("span");
    roomName.textContent = roomInfo.roomName;
    roomBtn.appendChild(roomName);

    // Hover panel; display brief room info upon hovering
    const roomContainer = document.createElement("div");
    roomContainer.classList.add("room-container");
    const hoverPanel = document.createElement("div");
    hoverPanel.classList.add("room-hover-panel");
    hoverPanel.setAttribute("popover", "auto");

    const roomCodeRow = document.createElement("div");
    roomCodeRow.classList.add("room-info-code-row");
    const roomCodeElement = document.createElement("p");
    roomCodeElement.textContent = `Room Code: ${roomInfo.roomCode}`;
    const copyRoomCodeBtn = document.createElement("button");
    copyRoomCodeBtn.classList.add("copy-room-code-btn");
    copyRoomCodeBtn.type = "button";
    copyRoomCodeBtn.textContent = "Copy";
    copyRoomCodeBtn.setAttribute("aria-label", "Copy room code");
    const copyStatus = document.createElement("span");
    copyStatus.classList.add("room-info-copy-status");
    copyStatus.setAttribute("aria-live", "polite");
    roomCodeRow.append(roomCodeElement, copyRoomCodeBtn);
    copyRoomCodeBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(roomInfo.roomCode);
            copyRoomCodeBtn.textContent = "Copied";
            copyStatus.textContent = "Room code copied";
        } catch (error) {
            console.error("Failed to copy room code:", error);
            copyStatus.textContent = "Copy failed. Select the room code to copy it.";
        }
    });
    const roomNameElement = document.createElement("p");
    roomNameElement.textContent = `Room Name: ${roomInfo.roomName}`;
    const roleElement = document.createElement("p");
    roleElement.textContent = `Role: ${role}`;

    hoverPanel.append(roomCodeRow, copyStatus);
    hoverPanel.appendChild(roomNameElement);
    hoverPanel.appendChild(roleElement);

    roomContainer.appendChild(roomBtn);
    roomContainer.appendChild(hoverPanel);
    setUpRoomInfoPanelPositioning(containerDiv);

    roomContainer.addEventListener("mouseenter", () => {
        showRoomInfoPanel(roomBtn, hoverPanel, containerDiv);
    });
    roomContainer.addEventListener("mouseleave", () => {
        scheduleRoomInfoPanelHide(hoverPanel);
    });
    hoverPanel.addEventListener("mouseenter", clearRoomInfoPanelHideTimer);
    hoverPanel.addEventListener("mouseleave", () => {
        scheduleRoomInfoPanelHide(hoverPanel);
    });
    roomBtn.addEventListener("focus", () => {
        showRoomInfoPanel(roomBtn, hoverPanel, containerDiv);
    });
    roomBtn.addEventListener("blur", (event) => {
        if (hoverPanel.contains(event.relatedTarget)) return;
        hideRoomInfoPanel(hoverPanel);
    });
    hoverPanel.addEventListener("toggle", (event) => {
        if (event.newState === "closed" && activeRoomInfoPanel?.hoverPanel === hoverPanel) {
            activeRoomInfoPanel = null;
        }
    });

    // Leave button; leave the room when clicked
    const leaveBtn = document.createElement("button");
    leaveBtn.className = "leave-btn";
    leaveBtn.dataset.roomCode = roomInfo.roomCode;
    leaveBtn.title = "Leave room";
    leaveBtn.setAttribute("aria-label", "Leave room");

    const leaveIcon = document.createElement("img");
    leaveIcon.src = "/assets/leave_icon.svg";
    leaveIcon.alt = "Leave room";
    leaveIcon.className = "leave-icon";
    leaveBtn.appendChild(leaveIcon);

    // Append buttons to the wrapper
    roomRow.appendChild(roomContainer);
    roomRow.appendChild(leaveBtn);

    // Delete button; enabled only for creator of the room
    // Delete the room from the database when clicked
    if (role === "creator") {
        const deleteBtn = document.createElement("button");
        deleteBtn.className = "delete-btn";
        deleteBtn.dataset.roomCode = roomInfo.roomCode;
        deleteBtn.title = "Delete room";
        deleteBtn.setAttribute("aria-label", "Delete room");

        const deleteIcon = document.createElement("img");
        deleteIcon.src = "/assets/delete_icon.svg";
        deleteIcon.alt = "Delete";
        deleteIcon.className = "delete-icon";
        deleteBtn.appendChild(deleteIcon);

        roomRow.appendChild(deleteBtn);
    }

    // Append the container to the rooms container (the list of containers about room)
    containerDiv.appendChild(roomRow);
}

function updateRoomCodeInURL(roomCode) {
    // Modify the url to reflect user entering this room without refreshing the page
    history.pushState({}, "", `/dashboard?room=${roomCode}`);
}

// Render the list of current active users in the room on Dashboard page UI
function renderMembers(membersElement, emptyMessageElement, membersHeadingElement, members) {
    // Render the member list container on displaying the empty message or not
    emptyMessageElement.hidden = members.length > 0;
    membersElement.hidden = members.length === 0;

    // Render the member list by appending any user that is currently active
    if (members.length > 0) {
        // Update the header
        membersHeadingElement.textContent = `Members (${members.length})`;

        // Empty the list first
        membersElement.innerHTML = "";

        // For each user that is currently active in the room, add info about the user to the list
        members.forEach(({ userId, username }) => {
            const item = document.createElement("li");
            item.textContent = `[${username}]: ${userId}`;
            membersElement.appendChild(item);
            // Scroll the browser window to the bottom of the members element
            membersElement.scrollTop = membersElement.scrollHeight;
        });
    }
}

// Fetch rooms information from server, and render them to Dashboard page UI
async function loadRooms() {
    // Retrieve info about all rooms the user has joined from server
    const result = await parseResponse(await getRoomsInfo());
    const roomsInfo = result.data.roomsInfo;

    // Render rooms info to Dashboard page UI
    const container = document.getElementById("rooms-container");
    // For each room, append the corresponding info to the room container
    roomsInfo.forEach(roomInfo => {
        appendRoomToRoomsContainer(
            container,
            roomInfo,
            roomInfo.role
        );
    });
}

export {
    renderBasicGui, 
    appendRoomToRoomsContainer, 
    updateRoomCodeInURL,
    renderMembers,
    loadRooms
};