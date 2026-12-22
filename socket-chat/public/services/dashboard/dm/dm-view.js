// dm-view.js

// Render the user's all existing DMs to dashboard 
function renderDirectConversations(conversations) {
    const list = document.getElementById("dm-conversations");
    const emptyState = document.getElementById("empty-dm-state");
    list.replaceChildren();

    emptyState.hidden = conversations.length > 0;

    conversations.forEach(({ conversationId, participant }) => {
        const item = document.createElement("li");
        item.className = "dm-conversation-row";
        item.dataset.conversationId = conversationId;
        item.textContent = participant.username
            ? `${participant.username} · ${participant.userId}`
            : participant.userId;
        list.appendChild(item);
    });
}

export { renderDirectConversations };
