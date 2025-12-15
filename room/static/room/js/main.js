// Biến global (nhận từ HTML): WS_URL
const ws = new WebSocket(WS_URL);
const myPeer = new Peer();
let myStream;

// --- 1. WEBSOCKET ROUTER (Điều hướng tin nhắn) ---
ws.onmessage = function (e) {
  const data = JSON.parse(e.data);
  switch (data.type) {
    case "draw":
      draw(data.x, data.y, data.color, false);
      break;
    case "clear":
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      break;
    case "chat":
      addMessage(data.msg, false);
      break;
    case "user-connected":
      connectToNewUser(data.peerId, myStream);
      break;
    case "yt_load":
      loadVideoById(data.videoId);
      break;
    case "timer_action":
      handleTimerAction(data.action);
      break;
    case "caro_move":
      handleCaroMove(data.index, data.player);
      break;
    case "caro_reset":
      initBoard();
      break;
    case "note":
      updateNoteContent(data.text);
      break;
  }
};

// --- 2. CAMERA & VIDEO CALL ---
const videoGrid = document.getElementById("video-grid");
const myVideo = document.createElement("video");
myVideo.muted = true; // Tắt tiếng mình để đỡ vang

if (videoGrid) {
  navigator.mediaDevices
    .getUserMedia({ video: true, audio: true })
    .then((stream) => {
      myStream = stream;
      addVideoStream(myVideo, stream);

      // Khi ai đó gọi mình
      myPeer.on("call", (call) => {
        call.answer(stream);
        const video = document.createElement("video");
        call.on("stream", (userStream) => addVideoStream(video, userStream));
      });

      // Gửi tín hiệu đã sẵn sàng
      myPeer.on("open", (id) => {
        if (ws.readyState === WebSocket.OPEN) sendJoin(id);
        else ws.onopen = () => sendJoin(id);
      });
    })
    .catch((err) => {
      console.error("Không mở được Camera:", err);
      alert("Không thể truy cập Camera. Hãy kiểm tra quyền truy cập!");
    });
}

function sendJoin(id) {
  ws.send(JSON.stringify({ type: "user-connected", peerId: id }));
}

function connectToNewUser(userId, stream) {
  const call = myPeer.call(userId, stream);
  const video = document.createElement("video");
  call.on("stream", (userStream) => addVideoStream(video, userStream));
  call.on("close", () => video.remove());
}

function addVideoStream(video, stream) {
  video.srcObject = stream;
  video.addEventListener("loadedmetadata", () => video.play());
  if (videoGrid) videoGrid.append(video);
}

// --- 3. CHAT ---
const chatInput = document.getElementById("chat-input");
if (chatInput) {
  function sendMessage() {
    const msg = chatInput.value;
    if (!msg) return;
    addMessage("Bạn: " + msg, true);
    ws.send(JSON.stringify({ type: "chat", msg: msg }));
    chatInput.value = "";
  }
  chatInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter") sendMessage();
  });
}

function addMessage(msg, isMe) {
  const chatBox = document.getElementById("chat-messages");
  if (!chatBox) return;
  const div = document.createElement("div");
  div.className = "message";
  div.innerHTML = isMe
    ? `<strong>Bạn:</strong> ${msg}`
    : `<strong>Bạn bè:</strong> ${msg}`;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// --- 4. WHITEBOARD (BẢNG VẼ) ---
const canvas = document.getElementById("whiteboard");
const ctx = canvas ? canvas.getContext("2d") : null;
const colorPicker = document.getElementById("color-picker");

if (canvas) {
  function resizeCanvas() {
    const parent = document.getElementById("board-tab");
    if (parent) {
      canvas.width = parent.offsetWidth;
      canvas.height = parent.offsetHeight;
    }
  }
  setTimeout(resizeCanvas, 1000); // Đợi tab render xong

  let drawing = false;
  function draw(x, y, color, isEmit = true) {
    if (!ctx) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 3, 0, Math.PI * 2);
    ctx.fill();
    if (isEmit)
      ws.send(JSON.stringify({ type: "draw", x: x, y: y, color: color }));
  }

  canvas.addEventListener("mousedown", () => (drawing = true));
  canvas.addEventListener("mouseup", () => (drawing = false));
  canvas.addEventListener("mousemove", (e) => {
    if (!drawing) return;
    const rect = canvas.getBoundingClientRect();
    const color = colorPicker ? colorPicker.value : "#000";
    draw(e.clientX - rect.left, e.clientY - rect.top, color, true);
  });
}

function clearBoard() {
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  ws.send(JSON.stringify({ type: "clear" }));
}

// --- 5. YOUTUBE ---
var player;
function onYouTubeIframeAPIReady() {
  player = new YT.Player("player", {
    height: "100%",
    width: "100%",
    videoId: "",
    playerVars: { autoplay: 1 },
  });
}
function loadYoutubeVideo() {
  const urlInput = document.getElementById("yt-url");
  if (!urlInput) return;
  const url = urlInput.value;
  const videoId = url.split("v=")[1]?.split("&")[0];
  if (videoId) {
    loadVideoById(videoId);
    ws.send(JSON.stringify({ type: "yt_load", videoId: videoId }));
  }
}
function loadVideoById(id) {
  if (player && player.loadVideoById) player.loadVideoById(id);
}

// --- 6. POMODORO TIMER ---
let timerInterval = null;
let timeLeft = 25 * 60;
const timerDisplay = document.getElementById("timer");

function updateTimerDisplay() {
  if (!timerDisplay) return;
  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  timerDisplay.innerText = `${m < 10 ? "0" + m : m}:${s < 10 ? "0" + s : s}`;
}

function sendTimerAction(action) {
  handleTimerAction(action);
  ws.send(JSON.stringify({ type: "timer_action", action: action }));
}

function handleTimerAction(action) {
  if (action === "start") {
    if (timerInterval) return;
    timerInterval = setInterval(() => {
      if (timeLeft > 0) {
        timeLeft--;
        updateTimerDisplay();
      } else {
        clearInterval(timerInterval);
        alert("Hết giờ tập trung!");
      }
    }, 1000);
  } else if (action === "pause") {
    clearInterval(timerInterval);
    timerInterval = null;
  } else if (action === "reset") {
    clearInterval(timerInterval);
    timerInterval = null;
    timeLeft = 25 * 60;
    updateTimerDisplay();
  }
}

// --- 7. GAME CARO ---
const caroBoard = document.getElementById("caro-board");
const boardSize = 16;
let currentPlayer = "X";
let gameActive = true;
let cells = [];

function initBoard() {
  if (!caroBoard) return;
  caroBoard.innerHTML = "";
  cells = [];
  currentPlayer = "X";
  gameActive = true;
  const turnDisplay = document.getElementById("turn-display");
  if (turnDisplay) turnDisplay.innerText = currentPlayer;

  for (let i = 0; i < boardSize * boardSize; i++) {
    const cell = document.createElement("div");
    cell.classList.add("cell");
    cell.dataset.index = i;
    cell.addEventListener("click", () => onCellClick(i));
    caroBoard.appendChild(cell);
    cells.push(cell);
  }
}
// Gọi initBoard ngay khi load
if (caroBoard) initBoard();

function onCellClick(index) {
  if (cells[index].innerText !== "" || !gameActive) return;
  handleCaroMove(index, currentPlayer);
  ws.send(
    JSON.stringify({ type: "caro_move", index: index, player: currentPlayer })
  );
}

function handleCaroMove(index, player) {
  if (!cells[index]) return;
  const cell = cells[index];
  cell.innerText = player;
  cell.classList.add(player.toLowerCase());

  if (checkWin(index, player)) {
    setTimeout(() => alert(`Người chơi ${player} thắng!`), 100);
    gameActive = false;
  } else {
    currentPlayer = player === "X" ? "O" : "X";
    const turnDisplay = document.getElementById("turn-display");
    if (turnDisplay) turnDisplay.innerText = currentPlayer;
  }
}

function resetGame() {
  initBoard();
  ws.send(JSON.stringify({ type: "caro_reset" }));
}

function checkWin(index, player) {
  const row = Math.floor(index / boardSize);
  const col = index % boardSize;
  const directions = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];

  for (let [dx, dy] of directions) {
    let count = 1;
    for (let step = 1; step < 5; step++) {
      const r = row + step * dx,
        c = col + step * dy;
      if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) break;
      if (cells[r * boardSize + c].innerText === player) count++;
      else break;
    }
    for (let step = 1; step < 5; step++) {
      const r = row - step * dx,
        c = col - step * dy;
      if (r < 0 || r >= boardSize || c < 0 || c >= boardSize) break;
      if (cells[r * boardSize + c].innerText === player) count++;
      else break;
    }
    if (count >= 5) return true;
  }
  return false;
}

// --- 8. SHARED NOTE ---
const noteArea = document.getElementById("shared-note");
if (noteArea) {
  noteArea.addEventListener("input", () => {
    const text = noteArea.value;
    const status = document.getElementById("note-status");
    if (status) status.innerText = "Đang đồng bộ...";
    ws.send(JSON.stringify({ type: "note", text: text }));
  });
}

function updateNoteContent(newText) {
  if (noteArea && noteArea.value !== newText) {
    const cursorPosition = noteArea.selectionStart;
    noteArea.value = newText;
    const status = document.getElementById("note-status");
    if (status) status.innerText = "Vừa cập nhật";
    if (document.activeElement === noteArea) {
      noteArea.setSelectionRange(cursorPosition, cursorPosition);
    }
  }
}
