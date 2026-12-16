// message-list-renderer.js

// Prepend the message exchanged over the room to the existing conversation
function prependMessage(conversationElement, content, senderUsername) {
    const item = document.createElement("li");
    item.textContent = `[${senderUsername}]: ${content}`;
    item.classList.add("message");
    conversationElement.prepend(item);
}

// Append the message received from other users in the room to the existing conversation
function appendMessage(conversationElement, content, senderUsername) {
    // Append the message to the conversation
    const item = document.createElement("li");
    item.textContent = `[${senderUsername}]: ${content}`;
    item.classList.add("message");
    conversationElement.appendChild(item);
    // Scroll the browser window to the bottom of the conversation element
    // conversationElement.scrollTop = conversationElement.scrollHeight;
}

// Prepend some older messages of the conversation on top of existing messages
function renderOlderMessages(conversationElement, messages) {
    if (!messages) return;

    // Prepend the fetch messages to the conversation element
    const prevHeight = conversationElement.scrollHeight;
    // Reverse the messages again due to the property of HTML element prepending
    messages.toReversed().forEach(m => {
        prependMessage(conversationElement, m.content, m.username);
    });
    const newHeight = conversationElement.scrollHeight;
    // Update the current location of the conversation element to provide smoother, more natural user scroll action
    // Without this step, prepending messages will immediately locate the user to the top of the conversation element
    // i.e. the user sees the older messages (located at top) first than the newer messages (located at bottom)
    conversationElement.scrollTop = newHeight - prevHeight;
} 

export {
    prependMessage,
    appendMessage,
    renderOlderMessages 
};