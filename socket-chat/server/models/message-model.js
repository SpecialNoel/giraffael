// message-model.js

import mongoose from "mongoose";

const Schema = mongoose.Schema;

// Schema for the "Message" model
const messageSchema = new Schema(
    {
        // room or directConversation identifies the message's conversation type
        room: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Room",
            // room is required if this message is not a DM message
            required() {
                return !this.directConversation;
            }
        },
        directConversation: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "DirectConversation",
            // directConversation is required if this message is not a message
            // sent over a room-chat
            required() {
                return !this.room;
            }
        },
        // sender is the User document who sent this message
        sender: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        // content is what this Message document is about
        content: {
            type: String,
            required: true,
            trim: true
        },
        // type specifies what kind of message this Message document is
        type: {
            type: String,
            enum: ["text", "image", "file"],
            required: true,
            default: "text"
        },
        // expiresAt enables message auto-deletion after it lived for a specified amount of time
        // This field should be specified during Message document creation
        // e.g.: expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // expires after 24h since creation
        expiresAt: {
            type: Date,
            default: null
        },
    }, 
    { timestamps: true } // Adds the createdAt and the updatedAt fields to each document
);

// Invalidate the message if it is both a DM message and a room-chat message
messageSchema.pre("validate", function () {
    if (this.room && this.directConversation) {
        this.invalidate(
            "directConversation",
            "A message cannot belong to both a room and a direct conversation."
        );
    }
});

// Set the message to expire exactly at the time stored in expiresAt
messageSchema.index(
    { expiresAt: 1 }, 
    { expireAfterSeconds: 0 }
);

// Compound index for room-chat conversation pagination
messageSchema.index({
    room: 1,
    createdAt: -1,
    _id: -1
});
// Compound index for DM pagination
messageSchema.index({
    directConversation: 1,
    createdAt: -1,
    _id: -1
});

// The "Message" model
const Message = mongoose.model("Message", messageSchema, "messages");
export { Message };
