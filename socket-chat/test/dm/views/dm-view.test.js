// dm-view.test.js

import test from "node:test";
import assert from "node:assert/strict";

import {
    renderDirectConversations,
    renderDirectMessages,
    prependDirectMessages,
    showDirectMessageView,
    showRoomChatView
} from "../../../public/services/dashboard/dm/dm-view.js";

class FakeElement {
    constructor(tagName = "div") {
        this.tagName = tagName;
        this.children = [];
        this.textContent = "";
        this.hidden = false;
        this.className = "";
        this.dataset = {};
    }

    appendChild(child) {
        this.children.push(child);
    }

    replaceChildren(...children) {
        this.children = children;
    }

    prepend(child) {
        this.children.unshift(child);
    }
}

function installDocument(t) {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
    const elements = {
        "dm-conversation-list": new FakeElement("ul"),
        "empty-dm-state": new FakeElement("p"),
        "dm-conversation": new FakeElement("ul"),
        "dm-chat-empty": new FakeElement("p"),
        "room-view": new FakeElement("section"),
        "dm-view": new FakeElement("section")
    };
    Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
            getElementById: (id) => elements[id],
            createElement: (tagName) => new FakeElement(tagName)
        }
    });

    t.after(() => {
        if (originalDescriptor) {
            Object.defineProperty(globalThis, "document", originalDescriptor);
        } else {
            delete globalThis.document;
        }
    });

    return elements;
}

test("renderDirectConversations displays participant identity using text content", (t) => {
    const elements = installDocument(t);

    renderDirectConversations([
        {
            conversationId: "conversation-id",
            participant: { userId: "TARGET12", username: "Target <script>" }
        }
    ]);

    assert.equal(elements["empty-dm-state"].hidden, true);
    assert.equal(elements["dm-conversation-list"].children.length, 1);
    const item = elements["dm-conversation-list"].children[0];
    assert.equal(item.tagName, "li");
    assert.equal(item.children[0].tagName, "button");
    assert.equal(item.children[0].dataset.conversationId, "conversation-id");
    assert.equal(item.children[0].textContent, "Target <script> · TARGET12");
});

test("renderDirectConversations shows the empty state when there are no DMs", (t) => {
    const elements = installDocument(t);

    renderDirectConversations([]);

    assert.equal(elements["dm-conversation-list"].children.length, 0);
    assert.equal(elements["empty-dm-state"].hidden, false);
});

test("renderDirectMessages displays message content as text and updates empty state", (t) => {
    const elements = installDocument(t);

    renderDirectMessages([
        { username: "Target", content: "<script>not markup</script>" }
    ]);

    assert.equal(elements["dm-chat-empty"].hidden, true);
    assert.equal(elements["dm-conversation"].children.length, 1);
    assert.equal(
        elements["dm-conversation"].children[0].textContent,
        "[Target]: <script>not markup</script>"
    );

    renderDirectMessages([]);
    assert.equal(elements["dm-chat-empty"].hidden, false);
    assert.equal(elements["dm-conversation"].children.length, 0);
});

test("DM and room panels can be switched independently", (t) => {
    const elements = installDocument(t);

    showDirectMessageView();
    assert.equal(elements["room-view"].hidden, true);
    assert.equal(elements["dm-view"].hidden, false);

    showRoomChatView();
    assert.equal(elements["room-view"].hidden, false);
    assert.equal(elements["dm-view"].hidden, true);
});

test("prependDirectMessages retains chronology while adding older items before newer ones", (t) => {
    const elements = installDocument(t);
    elements["dm-conversation"].scrollHeight = 40;
    elements["dm-conversation"].scrollTop = 0;

    prependDirectMessages([
        { username: "A", content: "oldest" },
        { username: "B", content: "newer" }
    ]);

    assert.deepEqual(
        elements["dm-conversation"].children.map((item) => item.textContent),
        ["[A]: oldest", "[B]: newer"]
    );
});
