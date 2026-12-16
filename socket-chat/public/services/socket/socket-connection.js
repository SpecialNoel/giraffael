// socket-connection.js

// Create a socket and establish connection with server socket
function connectSocket() {
    const socket = io({
        withCredentials: true,
        reconnection: false,
        timeout: 5000,
    });

    return new Promise((resolve, reject) => {
        const cleanup = () => {
            socket.off("connect", onConnect);
            socket.off("connect_error", onConnectError);
        };

        const onConnect = () => {
            cleanup();
            resolve(socket);
        };

        const onConnectError = (error) => {
            cleanup();
            socket.disconnect();
            reject(error);
        };

        socket.once("connect", onConnect);
        socket.once("connect_error", onConnectError);
    });
}

export { connectSocket };