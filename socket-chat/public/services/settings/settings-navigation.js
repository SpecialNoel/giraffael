// settings-navigation.js

function setUpRedirectButton(selector, destination) {
    const button = document.querySelector(selector);
    if (!button) return;

    button.addEventListener("click", () => {
        window.location.href = destination;
    });
}

function setUpBackToDashboardButton() {
    setUpRedirectButton(".back-to-dashboard-btn", "/dashboard");
}

function setUpLogoutButton() {
    setUpRedirectButton(".logout-btn", "/signin");
}

export {
    setUpBackToDashboardButton,
    setUpLogoutButton,
};
