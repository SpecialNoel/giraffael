// password-change-handler.js

import { parseResponse } from "../../utils/api.js";
import { handleUpdatePasswordRequest } from "./setting-api.js";
import { validatePasswordFormat } from "/shared/validation/password-format-validator.js";
import { getPasswordFields } from "./password-fields.js";
import { initializePasswordToggler, resetPasswordToggler } from "../../utils/password/password-toggler-handler.js";
import { initializePasswordStrengthMeter } from "../../utils/password/password-strength-meter-handler.js";
import { initializePasswordRuleChecker } from "../../utils/password/password-rule-checker-handler.js";

function resetPasswordTogglers() {
    const passwordFields = getPasswordFields();
    passwordFields.forEach(({ input, toggler }) => {
        resetPasswordToggler(input, toggler);
    });
}

function setUpOpenChangePasswordPanelBtn() {
    const changePasswordPanel = document.querySelector(".change-password-panel");
    const overlay = document.querySelector(".overlay");
    const openBtn = document.querySelector(".open-change-password-panel-btn");

    openBtn.addEventListener("click", () => {
        changePasswordPanel.classList.add("visible");
        overlay.classList.add("visible");
    });
}

function closeChangePasswordPanel() {
    const currentPasswordValue = document.querySelector(".current-password-value");
    const newPasswordValue = document.querySelector(".new-password-value");
    const confirmNewPasswordValue = document.querySelector(".confirm-new-password-value");
    const passwordStatus = document.querySelector(".password-status");
    const changePasswordPanel = document.querySelector(".change-password-panel");
    const overlay = document.querySelector(".overlay");

    currentPasswordValue.value = "";
    newPasswordValue.value = "";
    confirmNewPasswordValue.value = "";
    passwordStatus.textContent = "";

    resetPasswordTogglers();
    changePasswordPanel.classList.remove("visible");
    overlay.classList.remove("visible");
}

function setUpCloseChangePasswordPanelBtn() {
    const closeBtn = document.querySelector(".close-change-password-panel-btn");
    if (!closeBtn) return;

    closeBtn.addEventListener("click", closeChangePasswordPanel);
}

function setUpOverlay() {
    const overlay = document.querySelector(".overlay");
    overlay.addEventListener("click", closeChangePasswordPanel);
}

function initializePasswordVisibilityToggles() {
    const passwordFields = getPasswordFields();
    passwordFields.forEach(({ input, toggler }) => {
        initializePasswordToggler(input, toggler);
    });
}

function initializeNewPasswordStrengthMeter() {
    const passwordInputElement = document.querySelector(".new-password-value");
    const strengthMeter = document.querySelector("#password-meter");
    const feedbackText = document.querySelector("#password-feedback");
    initializePasswordStrengthMeter(passwordInputElement, strengthMeter, feedbackText);
}

function initializeNewPasswordRequirements() {
    const passwordInputElement = document.querySelector(".new-password-value");
    const minLengthRule = document.querySelector("#min-length-rule");
    const maxLengthRule = document.querySelector("#max-length-rule");
    initializePasswordRuleChecker(passwordInputElement, minLengthRule, maxLengthRule);
}

function setUpChangePasswordListener() {
    const changePasswordContainer = document.querySelector(".change-password-container");
    const passwordStatus = document.querySelector(".password-status");
    const currentPasswordValue = document.querySelector(".current-password-value");
    const newPasswordValue = document.querySelector(".new-password-value");
    const confirmNewPasswordValue = document.querySelector(".confirm-new-password-value");

    changePasswordContainer.addEventListener("submit", async (event) => {
        event.preventDefault();
        passwordStatus.textContent = "";

        const currentPassword = currentPasswordValue.value;
        const newPassword = newPasswordValue.value;
        const confirmNewPassword = confirmNewPasswordValue.value;

        const validateResult = validatePasswordFormat(newPassword);
        if (!validateResult.success) {
            passwordStatus.textContent = validateResult.message;
            return;
        }

        if (newPassword !== confirmNewPassword) {
            passwordStatus.textContent = "Passwords do not match";
            return;
        }

        try {
            const result = await parseResponse(
                await handleUpdatePasswordRequest(currentPassword, newPassword, confirmNewPassword)
            );
            passwordStatus.textContent = result.message;
            console.log("Password updated successfully.");
        } catch (err) {
            passwordStatus.textContent = err.message;
            console.error(err);
        }
    });
}

export {
    setUpOpenChangePasswordPanelBtn,
    setUpCloseChangePasswordPanelBtn,
    setUpOverlay,
    initializePasswordVisibilityToggles,
    initializeNewPasswordStrengthMeter,
    initializeNewPasswordRequirements,
    setUpChangePasswordListener,
};
