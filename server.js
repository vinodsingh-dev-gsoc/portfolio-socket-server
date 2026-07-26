const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Or specify your deployed Vercel domain
    methods: ["GET", "POST"],
  },
});

// In-memory storage for active visitors and chat messages
const users = new Map();
const messages = [];

io.on("connection", (socket) => {
  console.log("Visitor connected:", socket.id);

  // 1. Assign session ID and create visitor avatar/profile
  const sessionId = socket.handshake.auth.sessionId || `sess_${Date.now()}`;
  socket.emit("session", { sessionId });

  const newUser = {
    id: sessionId,
    socketId: socket.id,
    name: `Visitor ${Math.floor(Math.random() * 1000)}`,
    avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${socket.id}`,
    color: "#38bdf8",
    isOnline: true,
    flag: "🇮🇳", // You can use geoip-lite library for real country flags!
    createdAt: new Date().toISOString(),
  };

  users.set(socket.id, newUser);
  io.emit("users-updated", Array.from(users.values()));

  // 2. Broadcast mouse cursor movements to all other online visitors
  socket.on("cursor-change", (data) => {
    socket.broadcast.emit("cursor-changed", {
      pos: data.pos,
      socketId: socket.id,
    });
  });

  // 3. Handle Chat Initialization & Messaging
  socket.on("msgs-fetch-init", () => {
    socket.emit("msgs-receive-init", messages.slice(-50));
  });

  socket.on("msg-send", (content) => {
    const msg = {
      id: Date.now().toString(),
      sessionId,
      username: newUser.name,
      avatar: newUser.avatar,
      content,
      createdAt: new Date().toISOString(),
    };
    messages.push(msg);
    io.emit("msg-receive", msg);
  });

  // 4. Handle Disconnection
  socket.on("disconnect", () => {
    users.delete(socket.id);
    io.emit("users-updated", Array.from(users.values()));
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log(`Socket server live on port ${PORT} 🚀`));
