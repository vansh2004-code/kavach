# Kavach.ai: Multi-Modal AI Behavioral Anti-Cheat & Fraud Detection Dashboard

A high-fidelity, real-time dashboard monitoring player telemetry and anomalous behavior across multiple gaming and exam platforms. Powered by a React client frontend, custom Cyberpunk Dark Theme aesthetics, and a Node.js Express + WebSockets streaming backend pipeline.

## 🚀 Key Features
1. **Live Threat Stream Feed:** Real-time data feed streaming live client logs from gaming servers using WebSocket pipelines.
2. **Behavioral Discrepancy Matrix:** High-tech HUD metrics calculating Input Synchronization (macro detection), Network Jitter/Lag variance, and Micro-Movements (mouse snapping/aimbots).
3. **Interactive Security Actions:** Terminal action panels allowing administrators to `[ISOLATE]`, `[FLAG]`, or `[BLOCK]` clients in real-time, syncing state across connected terminals.
4. **Live Statistics Ribbon:** Fluctuating metrics tracking active streams, response latencies, and flag logs.
5. **Search & Filter Controls:** Multi-category search query parsing alongside custom status tab counts.

---

## 🛠️ Architecture Setup

The project uses a monorepo-style setup:
- **Root directory:** Vite + React (Frontend Client app)
- **`server/` directory:** Node.js + Express + WebSockets (`ws`) (Telemetry Backend API)

---

## ⚙️ Running Locally

Follow these steps to run both the frontend and backend concurrently.

### 1. Run the Telemetry Backend
Navigate to the server directory, install dependencies, and start the node server:
```bash
# Navigate to backend
cd server

# Install dependencies
npm install

# Start the Express + WebSocket server (Runs on port 3001)
npm start
```

### 2. Run the React Client
In a new terminal window, navigate to the root directory, install dependencies, and start the Vite dev server:
```bash
# Install frontend dependencies
npm install

# Run the dev server (Runs on port 5173)
npm run dev
```

Open your browser and navigate to **[http://localhost:5173](http://localhost:5173)** to see the live feed in action.

---

## 🔌 API Endpoints Reference

### REST APIs (Listening on port `3001`)
* `GET /api/threats`: Fetches the current memory buffer of active threats.
* `POST /api/action`: Sends action events. Updates target threat status in backend memory and broadcasts updates to clients.
  - Body: `{ id: "KAV-XXXX", actionType: "ISOLATE" | "FLAG" | "BLOCK" }`

### WebSockets (Listening on port `3001`)
Establishes a connection to `ws://localhost:3001` to stream data:
* Broadcast Event: `NEW_THREAT` (streams a new behavioral anomaly log).
* Broadcast Event: `UPDATE_THREAT` (streams updated status changes when administrative actions are dispatched).
