import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';

const app = express();
const PORT = 3001;

// Enable CORS so the React app can communicate with this API
app.use(cors());
app.use(express.json());

// Initial mock threat buffer
let threats = [
  {
    id: "KAV-9482",
    player: "Viper_Pro_99",
    platform: "Esports_IN",
    cheatType: "Aimbot AI",
    anomalyScore: 92,
    status: "Critical",
    timestamp: "10:48:12",
    platformInfo: "Windows 11 / Steam Client v2.4",
    flags: ["AI_AIM_DETECTED", "HIGH_ROTATION_SPEED", "SUB_TICK_SNAP"],
    metrics: { inputSync: 12, networkTelemetry: 18, microMovements: 95 },
    timeline: [
      { time: "10:48:10", event: "Client connection handshake verified", severity: "info" },
      { time: "10:48:11", event: "Sub-tick mouse rotation speed exceeds human limits (1200°/s)", severity: "warn" },
      { time: "10:48:12", event: "Inference model flags Aimbot AI with 92% confidence", severity: "error" }
    ]
  },
  {
    id: "KAV-4921",
    player: "Rummy_King_77",
    platform: "RMG_Rummy",
    cheatType: "Click Macro",
    anomalyScore: 68,
    status: "Warning",
    timestamp: "10:47:50",
    platformInfo: "Android 13 / RMG-App v4.2",
    flags: ["DUPLICATE_TAP_INTERVAL", "ADB_PORT_OPEN"],
    metrics: { inputSync: 88, networkTelemetry: 42, microMovements: 15 },
    timeline: [
      { time: "10:47:45", event: "Device telemetry reports ADB debugging enabled", severity: "warn" },
      { time: "10:47:48", event: "Touch tap intervals show constant 12ms synchronization", severity: "warn" },
      { time: "10:47:50", event: "Behavioral check reports potential click automation macro", severity: "warn" }
    ]
  },
  {
    id: "KAV-1082",
    player: "Exam_User_501",
    platform: "Exam_Portal",
    cheatType: "Browser Focus Loss",
    anomalyScore: 45,
    status: "Warning",
    timestamp: "10:47:15",
    platformInfo: "macOS Sonoma / Safari 17.5",
    flags: ["TAB_VISIBILITY_FALSE", "SECONDARY_DISPLAY_DETECTED"],
    metrics: { inputSync: 15, networkTelemetry: 12, microMovements: 48 },
    timeline: [
      { time: "10:47:00", event: "Session started - candidate camera active", severity: "info" },
      { time: "10:47:10", event: "Tab visibility changed to background (focus lost)", severity: "warn" },
      { time: "10:47:15", event: "Multiple keypresses captured out of browser viewport", severity: "warn" }
    ]
  },
  {
    id: "KAV-1120",
    player: "HealthyPlayer_1",
    platform: "Esports_IN",
    cheatType: "Healthy Session",
    anomalyScore: 14,
    status: "Healthy",
    timestamp: "10:46:55",
    platformInfo: "Windows 10 / Steam Direct Client",
    flags: ["NORMAL_TELEMETRY"],
    metrics: { inputSync: 5, networkTelemetry: 8, microMovements: 11 },
    timeline: [
      { time: "10:46:40", event: "Secure client login successful", severity: "info" },
      { time: "10:46:55", event: "Biometric input synchronization verified as organic", severity: "info" }
    ]
  },
  {
    id: "KAV-8302",
    player: "ShadowCoder",
    platform: "Exam_Portal",
    cheatType: "Proctoring Bypass",
    anomalyScore: 85,
    status: "Critical",
    timestamp: "10:46:12",
    platformInfo: "Windows 11 / Chrome 124",
    flags: ["VIRTUAL_CAMERA_DETECTED", "FACIAL_MISMATCH"],
    metrics: { inputSync: 25, networkTelemetry: 10, microMovements: 82 },
    timeline: [
      { time: "10:46:00", event: "Session started with browser lock enabled", severity: "info" },
      { time: "10:46:08", event: "Virtual audio/video sink detected (OBS Virtual Cam)", severity: "warn" },
      { time: "10:46:12", event: "Facial matching failed - mismatched candidate biometrics", severity: "error" }
    ]
  },
  {
    id: "KAV-3049",
    player: "Gamer_X_Rage",
    platform: "Esports_IN",
    cheatType: "Memory Injection",
    anomalyScore: 97,
    status: "Critical",
    timestamp: "10:45:50",
    platformInfo: "Windows 11 / Client v2.4",
    flags: ["PROCESS_HANDLE_HOOKED", "SIGNATURE_MATCH_ESP"],
    metrics: { inputSync: 45, networkTelemetry: 94, microMovements: 88 },
    timeline: [
      { time: "10:45:30", event: "Anticheat module loads driver signed at 2026-06-25", severity: "info" },
      { time: "10:45:42", event: "Unauthorized handle access to game memory space", severity: "error" },
      { time: "10:45:50", event: "Active memory injection signature matches ESP overlay tool", severity: "error" }
    ]
  },
  {
    id: "KAV-2940",
    player: "RummyPro_99",
    platform: "RMG_Rummy",
    cheatType: "Double Login",
    anomalyScore: 71,
    status: "Warning",
    timestamp: "10:45:10",
    platformInfo: "iOS 17.2 / RMG-App v4.2",
    flags: ["SIMULTANEOUS_GEO_LOGIN", "IP_COLLISION"],
    metrics: { inputSync: 10, networkTelemetry: 91, microMovements: 15 },
    timeline: [
      { time: "10:45:00", event: "User logged in from Bangalore region", severity: "info" },
      { time: "10:45:05", event: "Simultaneous session initiated from Mumbai region", severity: "warn" },
      { time: "10:45:10", event: "IP collision and geographical displacement flagged", severity: "warn" }
    ]
  },
  {
    id: "KAV-5923",
    player: "Chess_Master_9",
    platform: "Blitz_Chess",
    cheatType: "Input Injection",
    anomalyScore: 80,
    status: "Critical",
    timestamp: "10:44:35",
    platformInfo: "Windows 10 / Chrome 124",
    flags: ["PROBABILITY_DENSE_MOVES", "SIMULATED_MOUSE_PATH"],
    metrics: { inputSync: 98, networkTelemetry: 5, microMovements: 10 },
    timeline: [
      { time: "10:44:20", event: "Match began - rating ELO 2300", severity: "info" },
      { time: "10:44:30", event: "Move selection correlation matches Stockfish 16 at 99.4%", severity: "warn" },
      { time: "10:44:35", event: "Mouse path shows zero jerk/acceleration (simulated mouse events)", severity: "error" }
    ]
  },
  {
    id: "KAV-2849",
    player: "EliteSlayer_8",
    platform: "Esports_IN",
    cheatType: "Healthy Session",
    anomalyScore: 8,
    status: "Healthy",
    timestamp: "10:44:00",
    platformInfo: "Windows 11 / Steam Direct Client",
    flags: ["NORMAL_TELEMETRY"],
    metrics: { inputSync: 2, networkTelemetry: 6, microMovements: 8 },
    timeline: [
      { time: "10:43:50", event: "Matchmaking queue joined", severity: "info" },
      { time: "10:44:00", event: "Telemetry report status: Healthy", severity: "info" }
    ]
  }
];

// Mock generator data sets
const RANDOM_PLAYERS = [
  "GhostRide", "Overlord_X", "Aero_Striker", "Ludo_God_20", "AlphaPro",
  "HackerBuster", "Proctor_Shield", "Stealth_00", "CyberPhantom", "Zeus_Pawn",
  "PVP_Lover", "ClickMaster", "ApexFaker", "RummyShark", "WebProctor_Eye"
];

const PLATFORMS = ["Esports_IN", "RMG_Rummy", "Exam_Portal", "Blitz_Chess", "Poker_King"];

const CHEAT_POOLS = {
  Esports_IN: [
    { type: "Aimbot AI", scoreRange: [78, 98], status: "Critical" },
    { type: "ESP Overlay", scoreRange: [75, 94], status: "Critical" },
    { type: "Memory Injection", scoreRange: [85, 99], status: "Critical" },
    { type: "Healthy Session", scoreRange: [4, 19], status: "Healthy" }
  ],
  RMG_Rummy: [
    { type: "Click Macro", scoreRange: [45, 74], status: "Warning" },
    { type: "Double Login", scoreRange: [60, 80], status: "Warning" },
    { type: "Healthy Session", scoreRange: [2, 12], status: "Healthy" }
  ],
  Exam_Portal: [
    { type: "Browser Focus Loss", scoreRange: [40, 65], status: "Warning" },
    { type: "Proctoring Bypass", scoreRange: [76, 95], status: "Critical" },
    { type: "Healthy Session", scoreRange: [1, 15], status: "Healthy" }
  ],
  Blitz_Chess: [
    { type: "Input Injection", scoreRange: [70, 92], status: "Critical" },
    { type: "Healthy Session", scoreRange: [3, 10], status: "Healthy" }
  ],
  Poker_King: [
    { type: "Click Macro", scoreRange: [50, 72], status: "Warning" },
    { type: "Double Login", scoreRange: [65, 85], status: "Critical" },
    { type: "Healthy Session", scoreRange: [4, 18], status: "Healthy" }
  ]
};

// Threat telemetry generator
const generateMockThreat = () => {
  const platform = PLATFORMS[Math.floor(Math.random() * PLATFORMS.length)];
  const pool = CHEAT_POOLS[platform];
  const choice = pool[Math.floor(Math.random() * pool.length)];

  const player = RANDOM_PLAYERS[Math.floor(Math.random() * RANDOM_PLAYERS.length)] + "_" + (Math.floor(Math.random() * 89) + 10);
  const score = Math.floor(Math.random() * (choice.scoreRange[1] - choice.scoreRange[0] + 1)) + choice.scoreRange[0];
  const id = `KAV-${Math.floor(Math.random() * 9000) + 1000}`;

  const now = new Date();
  const timestamp = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  let inputSync = 0;
  let networkTelemetry = 0;
  let microMovements = 0;
  let flags = [];
  let timeline = [];
  let platformInfo = "";

  if (choice.type === "Aimbot AI") {
    inputSync = Math.floor(Math.random() * 15) + 5;
    networkTelemetry = Math.floor(Math.random() * 20) + 8;
    microMovements = Math.floor(Math.random() * 15) + 82;
    flags = ["AI_AIM_DETECTED", "HIGH_ROTATION_SPEED", "SUB_TICK_SNAP"];
    platformInfo = "Windows 11 / Steam Direct Client";
    timeline = [
      { time: timestamp, event: "Biometric movement path flagged for linear smoothing", severity: "warn" },
      { time: timestamp, event: "Sub-tick mouse rotation speed exceeds human capability (1250°/s)", severity: "warn" },
      { time: timestamp, event: "Inference Model confirms AI-Aimbot behavior", severity: "error" }
    ];
  } else if (choice.type === "ESP Overlay") {
    inputSync = Math.floor(Math.random() * 25) + 8;
    networkTelemetry = Math.floor(Math.random() * 12) + 4;
    microMovements = Math.floor(Math.random() * 25) + 68;
    flags = ["OVERLAY_RENDER_DETECTED", "WALLHACK_TRIGGER"];
    platformInfo = "Windows 10 / DirectX client hook";
    timeline = [
      { time: timestamp, event: "Overlay hook detected in viewport scan", severity: "warn" },
      { time: timestamp, event: "ESP render signature matches database profile #ESP-92", severity: "error" }
    ];
  } else if (choice.type === "Memory Injection") {
    inputSync = Math.floor(Math.random() * 30) + 10;
    networkTelemetry = Math.floor(Math.random() * 40) + 55;
    microMovements = Math.floor(Math.random() * 15) + 75;
    flags = ["PROCESS_HANDLE_HOOKED", "DLL_INJECTION_DETECTED"];
    platformInfo = "Windows 11 / Client v2.4";
    timeline = [
      { time: timestamp, event: "Unauthorized read/write handles opened in process space", severity: "warn" },
      { time: timestamp, event: "Signature matches cheat engine dynamic library payload", severity: "error" }
    ];
  } else if (choice.type === "Click Macro") {
    inputSync = Math.floor(Math.random() * 10) + 88;
    networkTelemetry = Math.floor(Math.random() * 18) + 8;
    microMovements = Math.floor(Math.random() * 8) + 4;
    flags = ["DUPLICATE_TAP_INTERVAL", "TOUCH_REPETITION"];
    platformInfo = "Android 13 / Client-RMG v4.2";
    timeline = [
      { time: timestamp, event: "Touch input coordinate variance is zero", severity: "warn" },
      { time: timestamp, event: "Uniform tap interval (12ms) flagged as click automation", severity: "warn" }
    ];
  } else if (choice.type === "Double Login") {
    inputSync = Math.floor(Math.random() * 15) + 4;
    networkTelemetry = Math.floor(Math.random() * 12) + 84;
    microMovements = Math.floor(Math.random() * 8) + 4;
    flags = ["SIMULTANEOUS_GEO_LOGIN", "IP_COLLISION"];
    platformInfo = "iOS 17.2 / Mobile Client";
    timeline = [
      { time: timestamp, event: "Active connection authenticated from new region", severity: "warn" },
      { time: timestamp, event: "Geographical mismatch: 1200km travel in 4s is physically impossible", severity: "error" }
    ];
  } else if (choice.type === "Browser Focus Loss") {
    inputSync = Math.floor(Math.random() * 15) + 8;
    networkTelemetry = Math.floor(Math.random() * 12) + 4;
    microMovements = Math.floor(Math.random() * 25) + 25;
    flags = ["TAB_VISIBILITY_FALSE", "BLUR_EVENT_FIRED"];
    platformInfo = "macOS Sequoia / Chrome 125";
    timeline = [
      { time: timestamp, event: "Tab focus loss event captured", severity: "warn" },
      { time: timestamp, event: "Window blur triggered: candidate switched active desktop space", severity: "warn" }
    ];
  } else if (choice.type === "Proctoring Bypass") {
    inputSync = Math.floor(Math.random() * 25) + 8;
    networkTelemetry = Math.floor(Math.random() * 12) + 4;
    microMovements = Math.floor(Math.random() * 15) + 78;
    flags = ["VIRTUAL_CAMERA_DETECTED", "FACIAL_MISMATCH"];
    platformInfo = "Windows 11 / Chrome 124";
    timeline = [
      { time: timestamp, event: "OBS virtual camera hardware loopback detected", severity: "warn" },
      { time: timestamp, event: "AI face recognition detects mismatch with registered photo", severity: "error" }
    ];
  } else if (choice.type === "Input Injection") {
    inputSync = Math.floor(Math.random() * 10) + 85;
    networkTelemetry = Math.floor(Math.random() * 8) + 4;
    microMovements = Math.floor(Math.random() * 8) + 4;
    flags = ["PROBABILITY_DENSE_MOVES", "SIMULATED_MOUSE_PATH"];
    platformInfo = "Windows 10 / Chrome 124";
    timeline = [
      { time: timestamp, event: "Mouse coordinates snap linearly between puzzle squares", severity: "warn" },
      { time: timestamp, event: "Inference model detects automated engine injection", severity: "error" }
    ];
  } else {
    inputSync = Math.floor(Math.random() * 12);
    networkTelemetry = Math.floor(Math.random() * 12);
    microMovements = Math.floor(Math.random() * 12);
    flags = ["NORMAL_TELEMETRY"];
    platformInfo = "macOS Sonoma / Client Native";
    timeline = [
      { time: timestamp, event: "Client connection handshake verified", severity: "info" },
      { time: timestamp, event: "Telemetry check: Healthy, zero indicators of anomaly", severity: "info" }
    ];
  }

  return {
    id,
    player,
    platform,
    cheatType: choice.type,
    anomalyScore: score,
    status: choice.status,
    timestamp,
    platformInfo,
    flags,
    metrics: { inputSync, networkTelemetry, microMovements },
    timeline
  };
};

// Create server and WebSocket endpoints
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Broadcast payload to all connected WebSocket clients
const broadcast = (data) => {
  const payload = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(payload);
    }
  });
};

// Live simulation loop
setInterval(() => {
  const newThreat = generateMockThreat();
  
  // Prepend threat log and truncate
  threats.unshift(newThreat);
  if (threats.length > 12) {
    threats = threats.slice(0, 12);
  }

  // Broadcast the new streaming log
  broadcast({ type: 'NEW_THREAT', data: newThreat });
}, 2500);

// REST API routes
app.get('/api/threats', (req, res) => {
  res.json(threats);
});

app.post('/api/action', (req, res) => {
  const { id, actionType } = req.body;
  let updatedThreat = null;

  threats = threats.map((t) => {
    if (t.id === id) {
      let updatedStatus = t.status;
      if (actionType === 'ISOLATE') updatedStatus = 'Isolated';
      else if (actionType === 'FLAG') updatedStatus = 'Flagged';
      else if (actionType === 'BLOCK') updatedStatus = 'Blocked';

      updatedThreat = { ...t, status: updatedStatus };
      return updatedThreat;
    }
    return t;
  });

  if (updatedThreat) {
    // Broadcast updated logs to all browser clients
    broadcast({ type: 'UPDATE_THREAT', data: updatedThreat });
    res.json({ success: true, threat: updatedThreat });
  } else {
    res.status(404).json({ success: false, message: 'Threat ID not found' });
  }
});

server.listen(PORT, () => {
  console.log(`[Kavach.ai Backend] Listening on http://localhost:${PORT}`);
});
