// dm-api.test.js

import test from "node:test";
import assert from "node:assert/strict";

import {
    createDirectConversation,
    fetchDirectConversationMessages,
    fetchDirectConversations,
    fetchPublicUserById
} from "../../../public/services/dashboard/dm/dm-api.js";

test("fetchPublicUserById URL-encodes the user ID in the lookup path", async (t) => {
    let requestedUrl;
    t.mock.method(globalThis, "fetch", async (url) => {
        requestedUrl = String(url);
        return { status: 200 };
    });

    await fetchPublicUserById("USER/ID");

    assert.equal(requestedUrl, "/users/USER%2FID");
});

test("createDirectConversation posts the target public user ID", async (t) => {
    let request;
    t.mock.method(globalThis, "fetch", async (url, options) => {
        request = { url: String(url), options };
        return { status: 200 };
    });

    await createDirectConversation("TARGET12");

    assert.equal(request.url, "/dms");
    assert.equal(request.options.method, "POST");
    assert.deepEqual(JSON.parse(request.options.body), { userId: "TARGET12" });
});

test("fetchDirectConversations requests the authenticated user's DM list", async (t) => {
    let requestedUrl;
    let requestedOptions;
    t.mock.method(globalThis, "fetch", async (url, options) => {
        requestedUrl = String(url);
        requestedOptions = options;
        return { status: 200 };
    });

    await fetchDirectConversations();

    assert.equal(requestedUrl, "/dms");
    assert.equal(requestedOptions.method, undefined);
    assert.equal(requestedOptions.credentials, "include");
});

test("fetchDirectConversationMessages encodes the conversation ID and cursor", async (t) => {
    let requestedUrl;
    t.mock.method(globalThis, "fetch", async (url) => {
        requestedUrl = String(url);
        return { status: 200 };
    });

    const cursor = {
        createdAt: "2026-12-20T10:00:00.000Z",
        messageObjectId: "507f1f77bcf86cd799439031"
    };
    await fetchDirectConversationMessages("conversation/id", cursor);

    const url = new URL(requestedUrl, "http://localhost");
    assert.equal(url.pathname, "/dms/conversation%2Fid/messages");
    assert.equal(url.searchParams.get("cursor"), JSON.stringify(cursor));
});
