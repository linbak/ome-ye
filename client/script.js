const socket = io();

const localVideo = document.getElementById("localVideo");
const remoteVideo = document.getElementById("remoteVideo");
const startBtn = document.getElementById("startBtn");
const nextBtn = document.getElementById("nextBtn");
const statusEl = document.getElementById("status");
const chatBox = document.getElementById("chatBox");
const messages = document.getElementById("messages");
const msgInput = document.getElementById("msgInput");
const sendBtn = document.getElementById("sendBtn");

let localStream = null;
let peer = null;
let hasCamera = true;

const config = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

// ================== INIT CAMERA ==================
async function initCamera() {
  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });
    localVideo.srcObject = localStream;
    hasCamera = true;
    console.log("Kamera aktif");
  } catch (err) {
    hasCamera = false;
    console.warn("Mode chat-only");
    statusEl.textContent = "Chat-only mode (no camera)";
  }
}

// ================== START ==================
startBtn.onclick = async () => {
  await initCamera();
  statusEl.textContent = "Searching...";
};

// ================== MATCHED ==================
socket.on("matched", async () => {
  statusEl.textContent = "Connected";
  chatBox.style.display = "block";
  messages.innerHTML = "";

  peer = new RTCPeerConnection(config);

  if (hasCamera && localStream) {
    localStream.getTracks().forEach(track => {
      peer.addTrack(track, localStream);
    });
  }

  peer.ontrack = e => {
    remoteVideo.srcObject = e.streams[0];
  };

  peer.onicecandidate = e => {
    if (e.candidate) socket.emit("signal", e.candidate);
  };

  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);
  socket.emit("signal", offer);
});

// ================== SIGNAL ==================
socket.on("signal", async data => {
  if (!peer) return;

  if (data.type === "offer") {
    await peer.setRemoteDescription(data);
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    socket.emit("signal", answer);
  }

  if (data.type === "answer") {
    await peer.setRemoteDescription(data);
  }

  if (data.candidate) {
    await peer.addIceCandidate(data);
  }
});

// ================== CHAT ==================
function addMsg(sender, text) {
  const div = document.createElement("div");
  div.textContent = sender + ": " + text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

sendBtn.onclick = () => {
  const msg = msgInput.value.trim();
  if (!msg) return;

  addMsg("Me", msg);
  socket.emit("chat", msg);
  msgInput.value = "";
};

socket.on("chat", msg => addMsg("Stranger", msg));

// ================== NEXT ==================
nextBtn.onclick = () => {
  resetConnection();
  socket.emit("next");
  statusEl.textContent = "Searching...";
};

// ================== RESET ==================
function resetConnection() {
  if (peer) {
    peer.close();
    peer = null;
  }

  remoteVideo.srcObject = null;
  messages.innerHTML = "";
  chatBox.style.display = "none";
}

// ================== PARTNER LEFT ==================
socket.on("partner_left", () => {
  resetConnection();
  statusEl.textContent = "Partner left, searching...";
});
