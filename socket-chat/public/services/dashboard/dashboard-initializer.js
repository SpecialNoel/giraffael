// dashboard-initializer.js

import { setUpRoomEvents } from "./room/room-controller.js";
import { initializeHistoryNavigation } from "./room/room-navigation.js";
import { loadRooms } from "./room/room-view.js";
import { setUpRoomBackBtn } from "./room/room-back-btn-handler.js";
import { setUpConversationScroller } from "../../services/dashboard/conversation/scroller-setter.js";
import { showPendingToast } from "../../utils/notifications.js";
import {
    loadDirectConversations,
    setUpDirectMessageUserFinder
} from "./dm/dm-controller.js";

// Set up event listeners for user dashboard services (HTTP endpoints operations)
async function initializeDashboard(socket) {
    // Set up the notification mechanism
    showPendingToast();

    // Set up the room logics (via HTTP endpoints, socket events, or both)
    setUpRoomEvents(socket);
    setUpDirectMessageUserFinder();
    // Load all existing DM summaries
    await loadDirectConversations();
    // Set up the application so that it navigates when the user uses the browser's Back and Forward buttons
    initializeHistoryNavigation(socket);
    // Fetch rooms information from server, and render them to Dashboard page UI
    loadRooms();
    // Set up the room-back button
    setUpRoomBackBtn(socket);
    // Set up scroller in the conversation element to fetch and load older messages upon user scrolling upwards
    await setUpConversationScroller();
}

export { initializeDashboard };