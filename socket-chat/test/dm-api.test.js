// dm-api.test.js

import test from "node:test";
import assert from "node:assert/strict";

import { fetchPublicUserById } from "../public/services/dashboard/dm/dm-api.js";

test("fetchPublicUserById URL-encodes the user ID in the lookup path", async (t) => {
    let requestedUrl;
    t.mock.method(globalThis, "fetch", async (url) => {
        requestedUrl = String(url);
        return { status: 200 };
    });

    await fetchPublicUserById("USER/ID");

    assert.equal(requestedUrl, "/users/USER%2FID");
});
