// username-form-handler.js

import { parseResponse } from "../../utils/api.js";
import { handleUpdateUsernameRequest } from "./setting-api.js";

function setUpChangeUsernameListener(currUsernameValue) {
    const usernameContainer = document.querySelector(".username-container");
    const usernameStatus = document.querySelector(".username-status");
    const usernameValue = document.querySelector(".username-value");

    usernameContainer.addEventListener("submit", async (event) => {
        event.preventDefault();

        const newUsername = usernameValue.value;
        if (newUsername === currUsernameValue) {
            usernameStatus.textContent = "No changes to save.";
            return;
        }

        try {
            const result = await parseResponse(await handleUpdateUsernameRequest(newUsername));
            usernameStatus.textContent = result.message;
            currUsernameValue = newUsername;
            console.log("Username updated successfully.");
        } catch (err) {
            usernameStatus.textContent = err.message;
            console.error(err);
        }
    });
}

export { setUpChangeUsernameListener };
