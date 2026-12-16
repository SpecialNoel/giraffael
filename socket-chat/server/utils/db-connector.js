// db-connector.js

import mongoose from "mongoose";

// Connect to MongoDB 
async function connectToDB() {
    try {
        const connectionString = process.env.MONGODB_URI;
        if (!connectionString) throw new Error("MONGODB_URI is not defined");

        await mongoose.connect(connectionString);
        console.log("Connected to MongoDB successfully");
    } catch (err) {
        console.error("MongoDB connection error:", err);
        throw err;
    }
}

export { connectToDB };
