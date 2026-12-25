// notifications.js

const pendingNotificationKey = "giraffael.pending-notification";
const activeNotifications = new Map();

// Find the container that lists all available notifications; create one if not yet exist
function getNotificationContainer() {
    let container = document.getElementById("app-notifications");
    if (container) return container;

    container = document.createElement("div");
    container.id = "app-notifications";
    container.className = "app-notifications";
    container.setAttribute("aria-label", "Notifications");
    document.body.appendChild(container);
    return container;
}

// Remove the notification 
function dismissNotification(message, notification) {
    if (!notification.isConnected || notification.classList.contains("app-notification--dismissed")) return;
    const activeNotification = activeNotifications.get(message);
    if (activeNotification?.element !== notification) return;

    notification.classList.add("app-notification--dismissed");
    activeNotification.removalTimeout = window.setTimeout(() => {
        notification.remove();
        if (activeNotifications.get(message)?.element === notification) {
            activeNotifications.delete(message);
        }
    }, 180);
}

// Display the message as a notification
function showToast(message, { type = "info", duration = 4000 } = {}) {
    if (typeof message !== "string" || !message.trim()) return;

    // If the same message is already showing, reset its timer
    const existing = activeNotifications.get(message);
    if (existing?.element.isConnected) {
        window.clearTimeout(existing.timeout);
        window.clearTimeout(existing.removalTimeout);
        existing.element.classList.remove("app-notification--dismissed");
        existing.timeout = window.setTimeout(
            () => dismissNotification(message, existing.element),
            duration
        );
        return;
    }

    // Construct the notification
    const notification = document.createElement("div");
    notification.className = `app-notification app-notification--${type}`;
    notification.setAttribute("role", type === "error" ? "alert" : "status");
    notification.setAttribute("aria-atomic", "true");

    // Add the message text on notification
    const text = document.createElement("span");
    text.textContent = message;

    // Add the "Close" button for user manual dismissal on notification
    const dismissButton = document.createElement("button");
    dismissButton.className = "app-notification__dismiss";
    dismissButton.type = "button";
    dismissButton.textContent = "Close";
    dismissButton.setAttribute("aria-label", "Dismiss notification");
    dismissButton.addEventListener("click", () => {
        const activeNotification = activeNotifications.get(message);
        window.clearTimeout(activeNotification?.timeout);
        dismissNotification(message, notification);
    });
    notification.append(text, dismissButton);
    
    // Append the notification to the notification container
    getNotificationContainer().appendChild(notification);

    // Add a auto-dismiss timer to the notification
    const timeout = window.setTimeout(
        () => dismissNotification(message, notification),
        duration
    );
    activeNotifications.set(message, { element: notification, timeout });
}

// Temporarily stores a message stored in sessionStorage for later navigation (e.g. leaving a room)
function queueToastForNextPage(message, type = "info") {
    try {
        sessionStorage.setItem(
            pendingNotificationKey,
            JSON.stringify({ message, type })
        );
    } catch (error) {
        console.error("Could not save notification for the next page:", error);
    }
}

// Reads and removes the message stored in sessionStorage, then display it as a notification
function showPendingToast() {
    let pendingNotification;
    try {
        const storedNotification = sessionStorage.getItem(pendingNotificationKey);
        if (!storedNotification) return;
        sessionStorage.removeItem(pendingNotificationKey);
        pendingNotification = JSON.parse(storedNotification);
    } catch (error) {
        console.error("Could not read the pending notification:", error);
        return;
    }

    showToast(pendingNotification.message, { type: pendingNotification.type });
}

export { showToast, queueToastForNextPage, showPendingToast };
