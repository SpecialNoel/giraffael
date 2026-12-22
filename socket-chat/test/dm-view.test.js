import test from "node:test";
import assert from "node:assert/strict";

import { renderDirectConversations } from "../public/services/dashboard/dm/dm-view.js";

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
}

function installDocument(t) {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
    const elements = {
        "dm-conversations": new FakeElement("ul"),
        "empty-dm-state": new FakeElement("p")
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
    assert.equal(elements["dm-conversations"].children.length, 1);
    assert.equal(elements["dm-conversations"].children[0].tagName, "li");
    assert.equal(
        elements["dm-conversations"].children[0].dataset.conversationId,
        "conversation-id"
    );
    assert.equal(
        elements["dm-conversations"].children[0].textContent,
        "Target <script> · TARGET12"
    );
});

test("renderDirectConversations shows the empty state when there are no DMs", (t) => {
    const elements = installDocument(t);

    renderDirectConversations([]);

    assert.equal(elements["dm-conversations"].children.length, 0);
    assert.equal(elements["empty-dm-state"].hidden, false);
});
