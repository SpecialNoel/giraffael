// index.js

import express from "express";
import path from "node:path";
import { parse } from "cookie"; // For Socket cookies
import cookieParser from "cookie-parser"; // For HTTP cookies
import { createServer } from "node:http";
import { Server } from "socket.io";

import { router as signInRouter } from "./server/routes/auth/sign-in-routes.js";
import { router as signUpRouter } from "./server/routes/auth/sign-up-routes.js";
import { router as dashboardRouter } from "./server/routes/dashboard/dashboard-routes.js";
import { router as settingsRouter } from "./server/routes/settings/settings-routes.js";
import { router as roomsRouter } from "./server/routes/rooms/rooms-routes.js";
import { router as usersRouter } from "./server/routes/users/users-routes.js";
import { router as directMessagesRouter } from "./server/routes/direct-messages/direct-messages-routes.js";

import { connectToDB } from "./server/utils/db-connector.js";

import { authenticateSocket } from "./server/services/socket/middleware/authenticate-socket.js";
import { registerEnterRoomHandler, registerExitRoomHandler } from "./server/services/socket/handlers/room-handler.js";
import { handleChat } from "./server/services/socket/handlers/chat-handler.js";
import { registerDirectMessageHandlers } from "./server/services/socket/handlers/direct-message-handler.js";
import { handleDisconnection } from "./server/services/socket/handlers/disconnection-handler.js";

// ==================== Express App ====================
// Initialize an Express application (a function handler)
const app = express();

/* 
   Expose the files inside the "public" folder to the browser when it requests them.
   Now "public" is treated as the root folder of the website files.
   This means that other files (like the html files) can directly call files inside "public",
   without adding "public" as part of the path. 
*/
app.use(express.static(path.join(process.cwd(), "public")));
// Expose files inside /share/validation to the browser, meaning that it is exposed to the public as well
app.use(
    "/shared/validation",
    express.static(path.join(process.cwd(), "shared/validation"))
);
app.use(express.json());
app.use(cookieParser());

// Set up page routings
app.use("/signin", signInRouter);
app.use("/signup", signUpRouter); 
app.use("/dashboard", dashboardRouter);
app.use("/settings", settingsRouter);
app.use("/rooms", roomsRouter);
app.use("/users", usersRouter);
app.use("/dms", directMessagesRouter);
app.get("/", (req, res) => {
    // Set the default displaying page to be the sign-in page
    res.redirect("/signin");
});
// ==================== Express App ====================

// ==================== Server Socket ==================== 
// Create an HTTP server on the application
const server = createServer(app);

// Create a SocketIO server on the HTTP server
const io = new Server(server);

// Connect to MongoDB
await connectToDB();

// Listen to client's request on socket connection
io.use(async (socket, next) => {
    // Parse cookie attribute from this request
    const cookies = parse(socket.handshake.headers.cookie || "");
    // Retrieve client's assigned accessToken from parsed cookie
    const accessToken = cookies.accessToken;
    
    // If the token was not received from client's browser and verified at server, reject this socket connection attempt
    if (!accessToken) return next(new Error("Error in connecting client socket: access token not found"));

    // Authenticate the user for operations handled with socket events
    await authenticateSocket(accessToken, socket, next);
});

// SocketIO server handles the connection event
io.on("connection", async (socket) => {
    // Note that the server has already authenticated the user at this point,
    // given that the socket connection between the user and server is established successfully
    console.log(`Authenticated User ${socket.user.userId} (SocketID: ${socket.id}) connected\n`);

    /* 
    * Store the room code of the current visiting room to the connecting socket
    * For each separate tab opened, the user logging in with the same credentials essentially
    * creates different, individual sockets, for which each of these sockets can only handle 
    * one communication from one room at a time. 
    * This enables the user to handle communications from multiple rooms via these sockets.
    */ 
    socket.activeRoomCode = null;
    socket.activeDirectConversationId = null;
    socket.directConversationRequestId = 0;

    socket.on("enterRoom", async (roomCode, cursor, shouldFetchConversation=true) => {
        // Register "enter room" socket events to the socket
        /* 
        * Join the user to the room inside the rooms managed with SocketIO,
        * fetch users with active membership and paginated conversation, and 
        * send them to this user (this socket)
        */
        await registerEnterRoomHandler(socket, roomCode, cursor, shouldFetchConversation);
    });
    socket.on("exitRoom", async (roomCode, callback) => {
        // Register "exit room" socket events to the socket
        await registerExitRoomHandler(socket, roomCode, callback);
    });
    socket.on("chatMessage", async ({ content, tmpId }, callback) => {
        // Register chat message socket event to the socket
        /*
        * Notify all other users about this, store this message to the database,
        * and notify this user about the status of this operation
        */
        await handleChat(socket, tmpId, content, callback);
    });
    /* Register the following socket events:
     * enterDirectConversation: triggered upon this user entering a DM
     * exitDirectConversation:  triggered upon this user exiting a DM
     * directChatMessage:       triggered upon this user sending a message in a DM
    */
    registerDirectMessageHandlers(socket);
    socket.on("disconnect", async () => {
        // Register client disconnection socket event to the socket
        /*
        * Leave the user from the room inside the rooms managed with SocketIO
        */
        await handleDisconnection(socket);
    });
})

// HTTP server listens on port 3000 (default localhost server for Express)
let hostname = "localhost";
// hostname = process.env.HOSTNAME || "localhost"; // private IP of this device

// Server port to listen on
const serverPort = process.env.PORT || 3000;

// Listen only on this computer for local testing (via "127.0.0.1").
// Use "0.0.0.0" to enable other devices on the local network to connect to this server.
server.listen(serverPort, "127.0.0.1", () => {
    console.log(`Server is running at http://${hostname}:${serverPort}/signin\n`)
});
// ==================== Server Socket ==================== 

export { io };