const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "../client")));

let waitingUser = null;

io.on("connection", (socket) => {
  if (waitingUser) {
    socket.partner = waitingUser;
    waitingUser.partner = socket;

    socket.emit("matched");
    waitingUser.emit("matched");

    waitingUser = null;
  } else {
    waitingUser = socket;
  }

  socket.on("signal", (data) => {
    if (socket.partner) {
      socket.partner.emit("signal", data);
    }
  });

  socket.on("chat", (msg) => {
    if (socket.partner) {
      socket.partner.emit("chat", msg);
    }
  });

  socket.on("next", () => {
    if (socket.partner) {
      socket.partner.emit("partner_left");
      socket.partner.partner = null;
    }
    socket.partner = null;
    waitingUser = socket;
  });

  socket.on("disconnect", () => {
    if (socket.partner) {
      socket.partner.emit("partner_left");
    }
    if (waitingUser === socket) waitingUser = null;
  });
});

server.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
