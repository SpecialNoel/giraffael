// dm-view.js

// Render the user's all existing DM summaries to dashboard 
function renderDirectConversations(conversations) {
    const list = document.getElementById("dm-conversations");
    const emptyState = document.getElementById("empty-dm-state");
    list.replaceChildren();

    emptyState.hidden = conversations.length > 0;

    conversations.forEach(({ conversationId, participant }) => {
        const item = document.createElement("li");
        item.className = "dm-conversation-row";
        // Clickable button which opens up a conversation with the corresponding
        // user upon clicking
        const button = document.createElement("button");
        button.type = "button";
        button.className = "dm-conversation-btn";
        button.dataset.conversationId = conversationId;
        button.dataset.participantName = participant.username || participant.userId;
        button.textContent = participant.username
            ? `${participant.username} · ${participant.userId}`
            : participant.userId;
        item.appendChild(button);
        list.appendChild(item);
    });
}

// Render messages to the DM message list
function renderDirectMessages(messages) {
    const list = document.getElementById("dm-messages");
    const emptyState = document.getElementById("dm-chat-empty");
    list.replaceChildren();
    emptyState.hidden = messages.length > 0;

    messages.forEach((message) => {
        const item = document.createElement("li");
        item.className = "message";
        item.textContent = `[${message.username}]: ${message.content}`;
        list.appendChild(item);
    });
    list.scrollTop = list.scrollHeight;
}

// Prepend messages to the DM message list
function prependDirectMessages(messages) {
    const list = document.getElementById("dm-messages");
    const previousHeight = list.scrollHeight;
    const previousScrollTop = list.scrollTop;

    messages.toReversed().forEach((message) => {
        const item = document.createElement("li");
        item.className = "message";
        item.textContent = `[${message.username}]: ${message.content}`;
        list.prepend(item);
    });

    list.scrollTop = list.scrollHeight - previousHeight + previousScrollTop;
}

// Append the message to the DM message list
function appendDirectMessage(message) {
    const list = document.getElementById("dm-messages");
    const emptyState = document.getElementById("dm-chat-empty");
    const item = document.createElement("li");
    item.className = "message";
    item.textContent = `[${message.username}]: ${message.content}`;
    list.appendChild(item);
    list.scrollTop = list.scrollHeight;
    emptyState.hidden = true;
    return item;
}

// Append the pending message to the DM message list
function appendPendingDirectMessage(content, temporaryId) {
    const list = document.getElementById("dm-messages");
    const item = document.createElement("li");
    item.className = "message sending";
    item.dataset.temporaryId = temporaryId;
    item.textContent = `[You]: ${content} — Sending…`;
    list.appendChild(item);
    document.getElementById("dm-chat-empty").hidden = true;
    list.scrollTop = list.scrollHeight;
    return item;
}

// Update the status of the pending message
function updatePendingDirectMessage(item, message) {
    item.classList.remove("sending", "failed");
    if (message) {
        item.classList.add("sent");
        item.textContent = `[${message.username}]: ${message.content}`;
        return;
    }

    item.classList.add("failed");
    item.textContent = `${item.textContent.replace(" — Sending…", "")} — Failed to send`;
}

// Switch to DM view
function showDirectMessageView() {
    document.getElementById("room-chat-view").hidden = true;
    document.getElementById("dm-chat-view").hidden = false;
}

// Switch to room-chat view
function showRoomChatView() {
    document.getElementById("dm-chat-view").hidden = true;
    document.getElementById("room-chat-view").hidden = false;
}

export {
    appendDirectMessage,
    appendPendingDirectMessage,
    renderDirectConversations,
    renderDirectMessages,
    prependDirectMessages,
    showDirectMessageView,
    showRoomChatView,
    updatePendingDirectMessage
};
