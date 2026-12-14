
import { createServer } from "node:http";
import express from "express";
import { Server } from "socket.io";
import mongoose from "mongoose";
import dotenv from "dotenv";

import Message from "./models/message.js";

dotenv.config();

const app = express();
const server = createServer(app);
const PORT = process.env.PORT || 5001;
const io = new Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL,
        methods: ["GET", "POST"]
    }
});


const ROOM = "group";

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB connected successfully");
    })
    .catch((error) => {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    });

// Socket.IO Connection
io.on("connection", (socket) => {

    console.log("User connected:", socket.id);

    // Join Room
    socket.on("joinRoom", async (userName) => {
        console.log(`${userName} joined the group`);

        await socket.join(ROOM);

        // Previous chat messages
        const messages = await Message.find()
            .sort({ ts: 1 })
            .lean();

        socket.emit("chatHistory", messages);

        socket.to(ROOM).emit("roomNotice", userName);
    });

    // Receive and Save Message
    socket.on("chatMessage", async (msg) => {
        try {
            const newMessage = await Message.create({
                id: msg.id,
                sender: msg.sender,
                text: msg.text,
                ts: msg.ts
            });

            io.to(ROOM).emit("chatMessage", newMessage.toObject());

        } catch (error) {
            console.error("Message save error:", error);
            socket.emit("messageError", "Message could not be saved");
        }
    });

    // Typing Event
    socket.on("typing", (userName) => {
        socket.to(ROOM).emit("typing", userName);
    });

    // Stop Typing Event
    socket.on("stopTyping", (userName) => {
        socket.to(ROOM).emit("stopTyping", userName);
    });

    // Disconnect
    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);
    });

});

// Default Route
app.get("/", (req, res) => {
    res.send("WebSocket Chat Server Running");
});

// Start Server after MongoDB connection
mongoose.connection.once("open", () => {
    server.listen(PORT, () => {
        console.log(`http://localhost:${PORT}`);
    });
});
