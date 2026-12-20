import { parseResponse } from "../../../utils/api.js";
import { fetchPublicUserById } from "./dm-api.js";

function setUpDirectMessageUserFinder() {
    // Get the components relevant for public user finding for DM
    const openButton = document.querySelector(".find-dm-user-btn");
    const dialog = document.getElementById("find-dm-user-dialog");
    const form = document.getElementById("find-dm-user-form");
    const userIdInput = document.getElementById("dm-user-id-input");
    const feedback = document.getElementById("dm-user-feedback");
    const result = document.getElementById("dm-user-result");
    const closeButton = document.querySelector(".cancel-find-dm-user-btn");
    const submitButton = document.querySelector(".find-dm-user-submit-btn");

    // Open up the dialog for finding the public user to DM
    openButton.addEventListener("click", () => {
        dialog.showModal();
        userIdInput.focus();
    });

    // Close the dialog upon clicking the cancel button
    closeButton.addEventListener("click", () => {
        dialog.close();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const userId = userIdInput.value.trim();
        if (!userId) return;

        feedback.textContent = "Searching…";
        feedback.classList.remove("dm-user-feedback--error");
        result.hidden = true;
        result.textContent = "";
        submitButton.disabled = true;

        try {
            // Send request to server to try fetch the corresponding user
            // using the input userId
            const response = await fetchPublicUserById(userId);
            const lookup = await parseResponse(response);
            const user = lookup.data;
            // Update the text holders to indicate to user that the
            // target public user was found
            result.textContent = user.username
                ? `${user.username} · ${user.userId}`
                : user.userId;
            result.hidden = false;
            feedback.textContent = "User found.";
        } catch (error) {
            // Update the text holders to indicate to user that the
            // finding was failed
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
}

export { setUpDirectMessageUserFinder };
