import { parseResponse } from "../../../utils/api.js";
import {
    createDirectConversation,
    fetchDirectConversations,
    fetchPublicUserById
} from "./dm-api.js";
import { renderDirectConversations } from "./dm-view.js";

function setUpDirectMessageUserFinder() {
    // Get the components relevant for public user finding for DM
    const openButton = document.querySelector(".find-dm-user-btn");
    const dialog = document.getElementById("find-dm-user-dialog");
    const form = document.getElementById("find-dm-user-form");
    const userIdInput = document.getElementById("dm-user-id-input");
    const feedback = document.getElementById("dm-user-feedback");
    const result = document.getElementById("dm-user-result");
    const resultIdentity = document.querySelector(".dm-user-result__identity");
    const closeButton = document.querySelector(".cancel-find-dm-user-btn");
    const submitButton = document.querySelector(".find-dm-user-submit-btn");
    const startButton = document.querySelector(".start-dm-btn");
    let foundUserId = null;

    // Open up the dialog for finding the public user to DM
    openButton.addEventListener("click", () => {
        dialog.showModal();
        userIdInput.focus();
    });

    // Close the dialog upon clicking the cancel button
    closeButton.addEventListener("click", () => {
        dialog.close();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const userId = userIdInput.value.trim();
        if (!userId) return;

        foundUserId = null;
        feedback.textContent = "Searching…";
        feedback.classList.remove("dm-user-feedback--error");
        result.hidden = true;
        resultIdentity.textContent = "";
        startButton.disabled = true;
        startButton.textContent = "Start DM";
        submitButton.disabled = true;

        try {
            // Send request to server to try fetch the corresponding user
            // using the input userId
            const response = await fetchPublicUserById(userId);
            const lookup = await parseResponse(response);
            const user = lookup.data;
            foundUserId = user.userId;
            resultIdentity.textContent = user.username
                ? `${user.username} · ${user.userId}`
                : user.userId;
            result.hidden = false;
            startButton.disabled = false;
            feedback.textContent = "User found.";
        } catch (error) {
            if (error.code === "USER_NOT_FOUND") {
                feedback.textContent = "No user found with that ID.";
            } else {
                console.error("Failed to find DM user:", error);
                feedback.textContent = "Could not look up that user. Please try again.";
            }
            feedback.classList.add("dm-user-feedback--error");
        } finally {
            submitButton.disabled = false;
        }
    });

    // Creates or reuses the conversation between the two users
    // upon clicking the start button
    startButton.addEventListener("click", async () => {
        if (!foundUserId || startButton.disabled) return;

        feedback.textContent = "Starting conversation…";
        feedback.classList.remove("dm-user-feedback--error");
        // Temporary disable the buttons to prevent duplicate requests 
        startButton.disabled = true;
        submitButton.disabled = true;

        try {
            // Create the DM conversation with the found user
            await parseResponse(await createDirectConversation(foundUserId));
            // Load the DM conservation with the found user
            const listLoaded = await loadDirectConversations();
            feedback.textContent = listLoaded
                ? "Conversation ready. Messaging will be available soon."
                : "Conversation started, but the list could not be refreshed.";
            startButton.textContent = "Conversation ready";
        } catch (error) {
            if (error.code === "USER_NOT_FOUND") {
                feedback.textContent = "That user is no longer available.";
            } else if (error.code === "SELF_DIRECT_MESSAGE") {
                feedback.textContent = "You cannot start a DM with your own account.";
            } else {
                console.error("Failed to start direct conversation:", error);
                feedback.textContent = "Could not start a conversation. Please try again.";
            }
            feedback.classList.add("dm-user-feedback--error");
            startButton.disabled = false;
        } finally {
            submitButton.disabled = false;
        }
    });
}

// Load all existing DMs
async function loadDirectConversations() {
    const feedback = document.getElementById("dm-list-feedback");
    try {
        // Fetch the user's all existing DMs
        const result = await parseResponse(await fetchDirectConversations());
        // Render these DMs to dashboard
        renderDirectConversations(result.data.conversations);
        feedback.textContent = "";
        return true;
    } catch (error) {
        console.error("Failed to load direct conversations:", error);
        feedback.textContent = "Could not load direct conversations. Please refresh the page.";
        return false;
    }
}

export { loadDirectConversations, setUpDirectMessageUserFinder };
