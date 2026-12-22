import test from "node:test";
import assert from "node:assert/strict";

import { setUpDirectMessageUserFinder } from "../public/services/dashboard/dm/dm-controller.js";

class FakeElement {
    constructor() {
        this.listeners = {};
        this.classList = {
            values: new Set(),
            add: (value) => this.classList.values.add(value),
            remove: (value) => this.classList.values.delete(value)
        };
        this.hidden = false;
        this.disabled = false;
        this.textContent = "";
        this.value = "";
        this.children = [];
        this.dataset = {};
        this.className = "";
    }

    addEventListener(eventName, handler) {
        this.listeners[eventName] = handler;
    }

    emit(eventName, event = {}) {
        return this.listeners[eventName]?.(event);
    }

    focus() {}
    showModal() {}
    close() {}
    closest(selector) {
        return `.${this.className}` === selector ? this : null;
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

function installDocument(t, elements) {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "document");
    Object.defineProperty(globalThis, "document", {
        configurable: true,
        value: {
            querySelector: (selector) => elements[selector],
            getElementById: (id) => elements[`#${id}`],
            createElement: () => new FakeElement()
        }
    });

    t.after(() => {
        if (originalDescriptor) {
            Object.defineProperty(globalThis, "document", originalDescriptor);
        } else {
            delete globalThis.document;
        }
    });
}

function makeElements() {
    return {
        ".find-dm-user-btn": new FakeElement(),
        "#find-dm-user-dialog": new FakeElement(),
        "#find-dm-user-form": new FakeElement(),
        "#dm-user-id-input": new FakeElement(),
        "#dm-user-feedback": new FakeElement(),
        "#dm-user-result": new FakeElement(),
        ".cancel-find-dm-user-btn": new FakeElement(),
        ".find-dm-user-submit-btn": new FakeElement(),
        ".start-dm-btn": new FakeElement(),
        ".dm-user-result__identity": new FakeElement(),
        "#dm-list-feedback": new FakeElement(),
        "#dm-conversations": new FakeElement(),
        "#empty-dm-state": new FakeElement(),
        ".dm-chat-back-btn": new FakeElement(),
        "#dm-chat-title": new FakeElement(),
        "#dm-chat-feedback": new FakeElement(),
        "#dm-messages": new FakeElement(),
        "#dm-chat-empty": new FakeElement(),
        "#dm-chat-feedback": new FakeElement(),
        "#dm-chat-title": new FakeElement(),
        "#room-chat-view": new FakeElement(),
        "#dm-chat-view": new FakeElement()
    };
}

function response(body, status = 200) {
    return { status, json: async () => body };
}

test("finder starts a DM for the found user", async (t) => {
    const elements = makeElements();
    const requests = [];
    const responses = [
        response({ success: true, data: { userId: "TARGET12", username: "Target" } }),
        response({
            success: true,
            data: {
                conversationId: "conversation-id",
                participant: { userId: "TARGET12", username: "Target" }
            }
        }),
        response({
            success: true,
            data: {
                conversations: [{
                    conversationId: "conversation-id",
                    participant: { userId: "TARGET12", username: "Target" }
                }]
            }
        })
    ];
    installDocument(t, elements);
    t.mock.method(globalThis, "fetch", async (url, options) => {
        requests.push({ url: String(url), options });
        return responses.shift();
    });

    setUpDirectMessageUserFinder();
    elements["#dm-user-id-input"].value = "TARGET12";
    await elements["#find-dm-user-form"].emit("submit", { preventDefault() {} });
    await elements[".start-dm-btn"].emit("click");

    assert.equal(requests[1].url, "/dms");
    assert.equal(requests[1].options.method, "POST");
    assert.deepEqual(JSON.parse(requests[1].options.body), { userId: "TARGET12" });
    assert.equal(requests[2].url, "/dms");
    assert.equal(elements["#dm-conversations"].children.length, 1);
    assert.equal(elements["#dm-user-feedback"].textContent, "Conversation ready. Messaging will be available soon.");
    assert.equal(elements[".start-dm-btn"].disabled, true);
});

test("finder keeps the found user available when starting a DM fails", async (t) => {
    const elements = makeElements();
    const responses = [
        response({ success: true, data: { userId: "TARGET12", username: "Target" } }),
        response(
            { success: false, error: { code: "SELF_DIRECT_MESSAGE", message: "Self DM" } },
            400
        )
    ];
    installDocument(t, elements);
    t.mock.method(globalThis, "fetch", async () => responses.shift());

    setUpDirectMessageUserFinder();
    elements["#dm-user-id-input"].value = "TARGET12";
    await elements["#find-dm-user-form"].emit("submit", { preventDefault() {} });
    await elements[".start-dm-btn"].emit("click");

    assert.equal(elements["#dm-user-feedback"].textContent, "You cannot start a DM with your own account.");
    assert.equal(
        elements["#dm-user-feedback"].classList.values.has("dm-user-feedback--error"),
        true
    );
    assert.equal(elements[".start-dm-btn"].disabled, false);
});

test("selecting a DM opens its panel and loads the conversation history", async (t) => {
    const elements = makeElements();
    const responses = [
        response({
            success: true,
            data: {
                messages: [{
                    messageObjectId: "message-id",
                    username: "Target",
                    content: "Hello",
                    type: "text",
                    createdAt: "2026-12-20T10:00:00.000Z"
                }],
                nextCursor: null,
                hasMore: false
            }
        })
    ];
    let requestedUrl;
    installDocument(t, elements);
    t.mock.method(globalThis, "fetch", async (url) => {
        requestedUrl = String(url);
        return responses.shift();
    });

    setUpDirectMessageUserFinder();
    const button = new FakeElement("button");
    button.className = "dm-conversation-btn";
    button.dataset.conversationId = "507f1f77bcf86cd799439021";
    button.dataset.participantName = "Target";
    await elements["#dm-conversations"].emit("click", { target: button });

    assert.equal(
        requestedUrl,
        "/dms/507f1f77bcf86cd799439021/messages"
    );
    assert.equal(elements["#dm-chat-title"].textContent, "Target");
    assert.equal(elements["#room-chat-view"].hidden, true);
    assert.equal(elements["#dm-chat-view"].hidden, false);
    assert.equal(elements["#dm-messages"].children.length, 1);
    assert.equal(elements["#dm-messages"].children[0].textContent, "[Target]: Hello");
});

test("scrolling to the top loads older DM messages with the response cursor", async (t) => {
    const elements = makeElements();
    const cursor = {
        createdAt: "2026-12-20T10:01:00.000Z",
        messageObjectId: "507f1f77bcf86cd799439032"
    };
    const responses = [
        response({
            success: true,
            data: {
                messages: [{
                    username: "Target",
                    content: "newer",
                    createdAt: cursor.createdAt
                }],
                nextCursor: cursor,
                hasMore: true
            }
        }),
        response({
            success: true,
            data: {
                messages: [{
                    username: "Current",
                    content: "older",
                    createdAt: "2026-12-20T10:00:00.000Z"
                }],
                nextCursor: {
                    createdAt: "2026-12-20T10:00:00.000Z",
                    messageObjectId: "507f1f77bcf86cd799439031"
                },
                hasMore: false
            }
        })
    ];
    const requests = [];
    installDocument(t, elements);
    t.mock.method(globalThis, "fetch", async (url) => {
        requests.push(String(url));
        return responses.shift();
    });

    setUpDirectMessageUserFinder();
    const button = new FakeElement("button");
    button.className = "dm-conversation-btn";
    button.dataset.conversationId = "507f1f77bcf86cd799439021";
    button.dataset.participantName = "Target";
    await elements["#dm-conversations"].emit("click", { target: button });
    elements["#dm-messages"].scrollTop = 0;
    await elements["#dm-messages"].emit("scroll");

    const olderMessagesUrl = new URL(requests[1], "http://localhost");
    assert.deepEqual(requests[0], "/dms/507f1f77bcf86cd799439021/messages");
    assert.equal(
        olderMessagesUrl.searchParams.get("cursor"),
        JSON.stringify(cursor)
    );
    assert.deepEqual(
        elements["#dm-messages"].children.map((item) => item.textContent),
        ["[Current]: older", "[Target]: newer"]
    );
});
