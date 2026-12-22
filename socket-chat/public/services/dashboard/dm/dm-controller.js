import { parseResponse } from "../../../utils/api.js";
import {
    createDirectConversation,
    fetchDirectConversationMessages,
    fetchDirectConversations,
    fetchPublicUserById
} from "./dm-api.js";
import {
    renderDirectConversations,
    renderDirectMessages,
    prependDirectMessages,
    showDirectMessageView,
    showRoomChatView
} from "./dm-view.js";

let activeDirectConversationRequest = 0;
let activeDirectConversation = null;

function setUpDirectMessageUserFinder() {
    // Get the components relevant for DM public user finding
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
    const conversationList = document.getElementById("dm-conversations");
    const messagesList = document.getElementById("dm-messages");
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

    // Open up the separate panel for DM upon clicking on an element (i.e. a DM summary) in conversation list
    conversationList.addEventListener("click", async (event) => {
        const conversationButton = event.target.closest(".dm-conversation-btn");
        if (!conversationButton) return;

        await openDirectConversation(
            conversationButton.dataset.conversationId,
            conversationButton.dataset.participantName
        );
    });

    // Redirect back to the room-chat view upon clicking the button
    document.querySelector(".dm-chat-back-btn").addEventListener("click", () => {
        activeDirectConversationRequest += 1;
        activeDirectConversation = null;
        showRoomChatView();
    });

    // Load older DM messages upon scrolling upward to the top
    messagesList.addEventListener("scroll", async () => {
        if (messagesList.scrollTop === 0) {
            await loadOlderDirectMessages();
        }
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
            // Load the user's all existing DM summaries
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

// Open a selected DM and retrieve its latest messages
async function openDirectConversation(conversationId, participantName) {
    // Initialize conversation state
    const requestId = ++activeDirectConversationRequest;
    const conversationState = {
        conversationId,
        cursor: null,
        hasMore: false,
        loading: false
    };
    activeDirectConversation = conversationState;
    // Switch to DM view
    const title = document.getElementById("dm-chat-title");
    const feedback = document.getElementById("dm-chat-feedback");
    title.textContent = participantName;
    feedback.textContent = "Loading messages…";
    renderDirectMessages([]);
    showDirectMessageView();

    try {
        // Fetch the messages of the target DM
        const result = await parseResponse(
            await fetchDirectConversationMessages(conversationId)
        );
        // Avoid rendering these DM messages in case of the current
        // request is outdated (i.e. the user started another request after this one)
        if (requestId !== activeDirectConversationRequest) return;

        // Render these DM messages to the DM message list
        renderDirectMessages(result.data.messages);
        conversationState.cursor = result.data.nextCursor;
        conversationState.hasMore = result.data.hasMore;
        feedback.textContent = "";
    } catch (error) {
        if (requestId !== activeDirectConversationRequest) return;

        // Reflect feedback if the message loading failed while
        // the user's current opened DM is the same one as the
        // message-loading DM we are working on
        console.error("Failed to load direct conversation messages:", error);
        feedback.textContent = error.code === "DIRECT_CONVERSATION_NOT_FOUND"
            ? "This conversation is unavailable."
            : "Could not load messages. Please try again.";
        feedback.classList.add("dm-user-feedback--error");
    }
}

// Load older DM messages
async function loadOlderDirectMessages() {
    const conversationState = activeDirectConversation;
    // Return early if there is no active DM, no more older messages
    // to load, or is currently loading older DM messages
    if (
        !conversationState ||
        !conversationState.hasMore ||
        conversationState.loading
    ) {
        return;
    }

    // Set loading to true to prevent duplicated request
    conversationState.loading = true;
    const feedback = document.getElementById("dm-chat-feedback");
    feedback.textContent = "";
    feedback.classList.remove("dm-user-feedback--error");
    try {
        // Fetch the messages of the target DM, with pagination
        const result = await parseResponse(
            await fetchDirectConversationMessages(
                conversationState.conversationId,
                conversationState.cursor
            )
        );
        // Before prepending older messages, check if current DM is
        // the same DM we are loading older messages.
        // We need to check this because it is possible for the user
        // to navigate to other DMs, or go back to room-chat view, while
        // we are trying to load older messages for this DM.
        if (activeDirectConversation !== conversationState) return;

        // Prepend older messages to the DM message list
        prependDirectMessages(result.data.messages);
        conversationState.cursor = result.data.nextCursor;
        conversationState.hasMore = result.data.hasMore;
        feedback.textContent = "";
    } catch (error) {
        if (activeDirectConversation !== conversationState) return;

        // Reflect feedback if the message loading failed while
        // the user's current opened DM is the same one as the
        // message-loading DM we are working on
        console.error("Failed to load older direct messages:", error);
        feedback.textContent = "Could not load older messages. Please try again.";
        feedback.classList.add("dm-user-feedback--error");
    } finally {
        conversationState.loading = false;
    }
}

// Load the user's all existing DM summaries
async function loadDirectConversations() {
    const feedback = document.getElementById("dm-list-feedback");
    try {
        // Fetch the user's all existing DM summaries
        const result = await parseResponse(await fetchDirectConversations());
        // Render these summaries to dashboard
        renderDirectConversations(result.data.conversations);
        feedback.textContent = "";
        return true;
    } catch (error) {
        console.error("Failed to load direct conversations:", error);
        feedback.textContent = "Could not load direct conversations. Please refresh the page.";
        return false;
    }
}

export {
    loadDirectConversations,
    loadOlderDirectMessages,
    openDirectConversation,
    setUpDirectMessageUserFinder
};
