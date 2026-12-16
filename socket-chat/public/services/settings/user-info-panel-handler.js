// user-info-panel-handler.js

import { parseResponse } from "../../utils/api.js";
import { handleGetUserInfoRequest } from "./setting-api.js";
import { setUpChangeUsernameListener } from "./username-form-handler.js";
import {
    setUpOpenChangePasswordPanelBtn,
    setUpCloseChangePasswordPanelBtn,
    setUpOverlay,
    initializePasswordVisibilityToggles,
    initializeNewPasswordStrengthMeter,
    initializeNewPasswordRequirements,
    setUpChangePasswordListener,
} from "./password-change-handler.js";

// Fetch userId from server, then update the value on Settings page; userId should be read-only
async function fetchAndUpdateUserId() {
    const userIdResult = await parseResponse(await handleGetUserInfoRequest("user-id"));
    if (!userIdResult.success) {
        alert("Error in fetching user id");
        return;
    }

    const userIdValue = document.querySelector(".user-id-value");
    userIdValue.textContent = userIdResult.data.userId;
}

// Fetch user email from server, then update the value on Settings page; user email should be read-only
async function fetchAndUpdateUserEmail() {
    const userEmailResult = await parseResponse(await handleGetUserInfoRequest("user-email"));
    if (!userEmailResult.success) {
        alert("Error in fetching user email");
        return;
    }

    const userEmailValue = document.querySelector(".user-email-value");
    userEmailValue.textContent = userEmailResult.data.userEmail;
}

// Set up the username container; username should be mutable
async function setUpUsernameContainer() {
    const usernameResult = await parseResponse(await handleGetUserInfoRequest("username"));
    if (!usernameResult.success) {
        alert("Error in fetching username");
        return;
    }
    
    const usernameValue = document.querySelector(".username-value");
    usernameValue.value = usernameResult.data.username;
    // Handle change-username requests upon submission
    setUpChangeUsernameListener(usernameValue.value);
}

// Set up the change password panel container
function setUpChangePasswordPanelContainer() {
    // Opens the change password panel when clicked
    setUpOpenChangePasswordPanelBtn();
    // Closes the change password panel when clicked
    setUpCloseChangePasswordPanelBtn();
    // Set up the overlay such that it closes when clicked
    setUpOverlay(); // overlay activates when change password panel is opened; it deactivates when the panel is closed

    // Enable the password togglers so that user can hide or show their inputted passwords
    initializePasswordVisibilityToggles();
    // Enable estimation on the strength meter of input password
    initializeNewPasswordStrengthMeter();
    // Enables dynamical password rule update to be displayed to user
    initializeNewPasswordRequirements();
    
    // Save the changes made to the password by sending received input to server
    setUpChangePasswordListener();
}

export { 
    fetchAndUpdateUserId, 
    fetchAndUpdateUserEmail, 
    setUpUsernameContainer,
    setUpChangePasswordPanelContainer
};