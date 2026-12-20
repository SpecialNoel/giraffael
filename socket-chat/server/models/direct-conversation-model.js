// direct-conversation-model.js

import mongoose from "mongoose";

const Schema = mongoose.Schema;

// Schema for the "DirectConversation" model
const directConversationSchema = new Schema(
    {
        // participantOne refers to the User document of one of the DM users
        participantOne: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        // participantTwo refers to the User document of the other one of the DM users
        participantTwo: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    { timestamps: true }
);

// Creates a compound unique index to speed up searching, and ensuring uniqueness of DM
// Duplicated inserts will fail with a duplicate key error
directConversationSchema.index(
    { participantOne: 1, participantTwo: 1 },
    { unique: true }
);

// The "DirectConversation" model
const DirectConversation = mongoose.model(
    "DirectConversation",
    directConversationSchema,
    "direct-conversations"
);

export { DirectConversation };
