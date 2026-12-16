// room-url.js

// Retrieve room code from url parameters
function getRoomCodeFromUrl() {
    return new URLSearchParams(window.location.search).get("room");
}

export { 
    getRoomCodeFromUrl
};