import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  Activity,
  Cpu,
  AlertTriangle,
  Settings,
  Search,
  Terminal,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Info,
  Sliders,
  Lock,
  User,
  Globe,
  Server,
  X,
  Bell,
  Zap,
  MousePointer,
  Wifi,
  Keyboard,
  ShieldAlert,
  Play,
  Pause,
  RefreshCw,
  SlidersHorizontal,
  LayoutDashboard
} from 'lucide-react';

export default function App() {
  // Main live threats feed state
  const [threats, setThreats] = useState([]);
  
  // Selected threat for the detail inspector pane
  const [selectedThreat, setSelectedThreat] = useState(null);

  // Sidebar navigation active state
  const [activeSidebar, setActiveSidebar] = useState('live-stream');

  // Search and Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  // Live metrics ribbon states with fluctuations
  const [totalStreams, setTotalStreams] = useState(142530);
  const [avgLatency, setAvgLatency] = useState(13.82);
  const [anomaliesFlagged, setAnomaliesFlagged] = useState(1284);
  const [accuracy, setAccuracy] = useState(99.87);
  
  // Streaming pipeline running state (Allows pausing socket render)
  const [isStreaming, setIsStreaming] = useState(true);

  // HUD Toast Notification Stack
  const [toasts, setToasts] = useState([]);

  // Use refs to avoid stale closures in the WebSocket handlers
  const isStreamingRef = useRef(isStreaming);
  useEffect(() => {
    isStreamingRef.current = isStreaming;
  }, [isStreaming]);

  // 1. BACKEND SYNC EFFECT (REST & WEBSOCKETS CLIENT)
  useEffect(() => {
    // A. Fetch initial active threats buffer
    const fetchInitialThreats = async () => {
      try {
        const response = await fetch('http://localhost:3001/api/threats');
        const data = await response.json();
        setThreats(data);
        if (data.length > 0) {
          setSelectedThreat(data[0]);
        }
      } catch (err) {
        console.error('[Kavach Connection] Failed to fetch initial threats:', err);
      }
    };
    fetchInitialThreats();

    // B. Establish WebSocket connection for real-time Kafka stream pushes
    let ws;
    const connectWebSocket = () => {
      ws = new WebSocket('ws://localhost:3001');

      ws.onopen = () => {
        console.log('[Kavach Connection] WebSocket Telemetry Channel Active');
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);

        if (message.type === 'NEW_THREAT') {
          // If streaming pipeline is paused on HUD, drop incoming logs
          if (!isStreamingRef.current) return;

          const newThreat = message.data;
          setThreats(prev => {
            const updated = [newThreat, ...prev];
            if (updated.length > 12) {
              return updated.slice(0, 12);
            }
            return updated;
          });

          if (newThreat.status === 'Critical' || newThreat.status === 'Warning') {
            setAnomaliesFlagged(c => c + 1);
          }
        } else if (message.type === 'UPDATE_THREAT') {
          const updatedThreat = message.data;
          // Dynamically update the row in the feed list
          setThreats(prev => prev.map(t => t.id === updatedThreat.id ? updatedThreat : t));
        }
      };

      ws.onclose = () => {
        console.log('[Kavach Connection] WebSocket Channel Lost. Reconnecting in 3s...');
        setTimeout(connectWebSocket, 3000);
      };

      ws.onerror = (err) => {
        console.error('[Kavach Connection] WebSocket Error:', err);
        ws.close();
      };
    };

    connectWebSocket();

    return () => {
      if (ws) ws.close();
    };
  }, []);

  // Telemetry metric fluctuations effect
  useEffect(() => {
    const telemetryInterval = setInterval(() => {
      // Fluctuates streams count +/- 15
      setTotalStreams(prev => prev + (Math.floor(Math.random() * 25) - 12));
      // Fluctuates latency between 12.3ms and 15.9ms
      setAvgLatency(parseFloat((12.3 + Math.random() * 3.6).toFixed(2)));
      // Fluctuates accuracy very slightly
      setAccuracy(parseFloat((99.84 + Math.random() * 0.05).toFixed(2)));
    }, 1500);

    return () => clearInterval(telemetryInterval);
  }, []);

  // Sync the detail inspector view with the active updated state from the server
  useEffect(() => {
    if (selectedThreat) {
      const currentSelected = threats.find(t => t.id === selectedThreat.id);
      if (currentSelected && JSON.stringify(currentSelected) !== JSON.stringify(selectedThreat)) {
        setSelectedThreat(currentSelected);
      }
    }
  }, [threats, selectedThreat]);

  // Auto-remove toasts after 4 seconds
  useEffect(() => {
    if (toasts.length > 0) {
      const timer = setTimeout(() => {
        setToasts(prev => prev.slice(0, -1));
      }, 4000);
      return () => clearTimeout(timer);
    }
  }, [toasts]);

  // 3. LIVE INTERACTIVE ACTIONS (Sends request to backend REST API)
  const handleAction = async (threatId, actionType) => {
    try {
      const response = await fetch('http://localhost:3001/api/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: threatId, actionType })
      });
      const result = await response.json();

      if (result.success) {
        const targetThreat = threats.find(t => t.id === threatId) || selectedThreat;
        let actionMsg = "";
        
        if (actionType === 'ISOLATE') {
          actionMsg = `⚠️ SESSION SANDBOXED: Player ${targetThreat?.player || ''} (${threatId}) isolated to isolated sandbox environment.`;
        } else if (actionType === 'FLAG') {
          actionMsg = `🚩 CRITICAL FLAG ADDED: Behavioral alert threshold heightened for Player ${targetThreat?.player || ''} (${threatId}).`;
        } else if (actionType === 'BLOCK') {
          actionMsg = `🚫 SESSION BANNED: Player connection terminated. MAC/IP blacklisted for ${targetThreat?.player || ''} (${threatId}).`;
        }

        // Add toast notification locally
        const newToast = {
          id: Date.now() + Math.random(),
          type: actionType,
          message: actionMsg,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        };
        setToasts(prev => [newToast, ...prev].slice(0, 5));
      }
    } catch (error) {
      console.error('[Kavach Connection] Failed to post action to server:', error);
    }
  };

  // 4. FILTERS & SEARCH PROCESS
  const filteredThreats = threats.filter(threat => {
    // 1. Filter by Status tabs
    let matchesStatus = true;
    if (statusFilter === 'Critical') matchesStatus = threat.status === 'Critical';
    else if (statusFilter === 'Warning') matchesStatus = threat.status === 'Warning';
    else if (statusFilter === 'Healthy') matchesStatus = threat.status === 'Healthy';
    else if (statusFilter === 'Isolated') matchesStatus = threat.status === 'Isolated';
    else if (statusFilter === 'Flagged') matchesStatus = threat.status === 'Flagged';
    else if (statusFilter === 'Blocked') matchesStatus = threat.status === 'Blocked';

    // 2. Filter by Search Query (Platform, Cheat Type, Player Name, ID)
    const query = searchQuery.toLowerCase().trim();
    let matchesSearch = true;
    if (query !== '') {
      matchesSearch =
        threat.player.toLowerCase().includes(query) ||
        threat.platform.toLowerCase().includes(query) ||
        threat.cheatType.toLowerCase().includes(query) ||
        threat.id.toLowerCase().includes(query);
    }

    return matchesStatus && matchesSearch;
  });

  // Calculate stream counts for status filtering buttons
  const allCount = threats.length;
  const criticalCount = threats.filter(t => t.status === 'Critical').length;
  const warningCount = threats.filter(t => t.status === 'Warning').length;
  const healthyCount = threats.filter(t => t.status === 'Healthy').length;

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100 selection:bg-indigo-500 selection:text-white relative">
      
      {/* 🚀 TOAST NOTIFICATION CONTAINER */}
      <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 max-w-md w-full pointer-events-none">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`pointer-events-auto p-4 rounded-lg border backdrop-blur-md shadow-lg transition-all duration-300 transform translate-x-0 flex items-start gap-3 animate-fade-in ${
              toast.type === 'ISOLATE'
                ? 'bg-cyan-950/80 border-cyan-500/50 text-cyan-200 cyber-glow-cyan'
                : toast.type === 'FLAG'
                ? 'bg-amber-950/80 border-amber-500/50 text-amber-200 cyber-glow-amber'
                : 'bg-rose-950/80 border-rose-500/50 text-rose-200 cyber-glow-rose'
            }`}
          >
            <div className="mt-0.5">
              {toast.type === 'ISOLATE' && <Lock className="w-5 h-5 text-cyan-400" />}
              {toast.type === 'FLAG' && <AlertTriangle className="w-5 h-5 text-amber-400" />}
              {toast.type === 'BLOCK' && <XCircle className="w-5 h-5 text-rose-400" />}
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold tracking-wide uppercase font-mono">{toast.type} INITIATED</p>
              <p className="text-xs mt-1 text-slate-300 font-sans leading-relaxed">{toast.message}</p>
              <span className="text-[10px] opacity-60 mt-2 block font-mono">{toast.time}</span>
            </div>
            <button
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* 🧭 SIDEBAR NAVIGATION */}
      <aside className="w-64 border-r border-slate-900 bg-slate-950/80 backdrop-blur-md flex flex-col shrink-0">
        {/* Brand Header */}
        <div className="h-16 px-6 border-b border-slate-900 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-lg shadow-indigo-500/25 border border-indigo-400/30">
            <Shield className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-black tracking-widest text-lg bg-clip-text text-transparent bg-gradient-to-r from-slate-100 to-slate-300">
                KAVACH
              </span>
              <span className="text-indigo-400 font-mono font-bold text-xs px-1 py-0.5 rounded bg-indigo-500/10 border border-indigo-500/20">
                AI
              </span>
            </div>
            <p className="text-[9px] text-slate-500 tracking-wider font-mono">BEHAVIORAL PIPELINE</p>
          </div>
        </div>

        {/* Sidebar Navigation Links */}
        <nav className="flex-1 py-6 px-4 space-y-1">
          <div className="text-[10px] text-slate-600 font-bold uppercase tracking-wider px-3 mb-2 font-mono">
            Anti-Cheat Systems
          </div>
          
          <button
            onClick={() => setActiveSidebar('live-stream')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 font-mono ${
              activeSidebar === 'live-stream'
                ? 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 shadow-[inset_0_0_10px_rgba(99,102,241,0.1)]'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Activity className={`w-4.5 h-4.5 ${activeSidebar === 'live-stream' ? 'text-indigo-400 animate-pulse' : 'text-slate-500'}`} />
            <span>Live Threat Feed</span>
            <span className="ml-auto w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
          </button>

          <button
            onClick={() => setActiveSidebar('models')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 font-mono ${
              activeSidebar === 'models'
                ? 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 shadow-[inset_0_0_10px_rgba(99,102,241,0.1)]'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent'
            }`}
          >
            <Cpu className="w-4.5 h-4.5 text-slate-500" />
            <span>AI Model Engine</span>
            <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400">v1.2-Pro</span>
          </button>

          <button
            onClick={() => setActiveSidebar('rules')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 font-mono ${
              activeSidebar === 'rules'
                ? 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 shadow-[inset_0_0_10px_rgba(99,102,241,0.1)]'
                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent'
            }`}
          >
            <AlertTriangle className="w-4.5 h-4.5 text-slate-500" />
            <span>Anomaly Rules</span>
          </button>

          <div className="pt-6">
            <div className="text-[10px] text-slate-600 font-bold uppercase tracking-wider px-3 mb-2 font-mono">
              Management
            </div>
            <button
              onClick={() => setActiveSidebar('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 font-mono ${
                activeSidebar === 'settings'
                  ? 'bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 shadow-[inset_0_0_10px_rgba(99,102,241,0.1)]'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Settings className="w-4.5 h-4.5 text-slate-500" />
              <span>Platform Config</span>
            </button>
          </div>
        </nav>

        {/* Pipeline Control HUD Panel */}
        <div className="p-4 border-t border-slate-900 bg-slate-900/10">
          <div className="p-3.5 rounded-lg border border-slate-800 bg-slate-900/30 backdrop-blur-md">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400 font-mono font-semibold">Streaming State</span>
              <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${isStreaming ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25' : 'bg-slate-800 text-slate-400'}`}>
                {isStreaming ? "ONLINE" : "PAUSED"}
              </span>
            </div>
            
            {/* Stream toggle buttons */}
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button
                onClick={() => setIsStreaming(true)}
                className={`py-1.5 px-2 text-xs rounded font-mono border flex items-center justify-center gap-1.5 transition-all ${
                  isStreaming 
                    ? 'bg-emerald-600/25 border-emerald-500/50 text-emerald-300' 
                    : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Resume</span>
              </button>
              <button
                onClick={() => setIsStreaming(false)}
                className={`py-1.5 px-2 text-xs rounded font-mono border flex items-center justify-center gap-1.5 transition-all ${
                  !isStreaming 
                    ? 'bg-amber-600/25 border-amber-500/50 text-amber-300' 
                    : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                }`}
              >
                <Pause className="w-3 h-3 fill-current" />
                <span>Pause</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 🖥️ MAIN VIEW AREA */}
      <main className="flex-1 flex flex-col min-w-0 bg-slate-950">
        
        {/* Top Header Section */}
        <header className="h-16 border-b border-slate-900 px-8 flex items-center justify-between bg-slate-950/80 backdrop-blur-md z-10 shrink-0">
          <div className="flex items-center gap-4">
            <h1 className="text-xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-slate-50 to-slate-200">
              {activeSidebar === 'live-stream' && "Behavioral Anti-Cheat Engine HUD"}
              {activeSidebar === 'models' && "AI Model Engine Diagnostics"}
              {activeSidebar === 'rules' && "Dynamic Behavioral Rulesets"}
              {activeSidebar === 'settings' && "Kavach Platform Configuration"}
            </h1>
            <span className="h-4 w-px bg-slate-800"></span>
            <div className="flex items-center gap-2 text-slate-400 font-mono text-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>KAFKA PIPELINE: ACTIVE_LIVE</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Timestamp HUD */}
            <div className="text-right font-mono hidden md:block">
              <p className="text-[10px] text-slate-500">SYSTEM TIME</p>
              <p className="text-xs text-slate-300 font-semibold tracking-widest uppercase">2026-07-01 10:44 AM</p>
            </div>
            
            <div className="relative">
              <button className="p-2 rounded-lg border border-slate-800 hover:bg-slate-900 transition-colors text-slate-400 hover:text-slate-200 relative">
                <Bell className="w-4 h-4" />
                {toasts.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse-ring"></span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* 📊 REAL-TIME TELEMETRY METRIC RIBBON */}
        <section className="px-8 py-6 border-b border-slate-900/50 bg-slate-950 shrink-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Counter 1: Active Streams */}
            <div className="p-4 rounded-xl border border-slate-900 bg-slate-900/20 hover:border-slate-800/80 transition-all flex items-center justify-between group shadow-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 font-mono tracking-wider font-semibold">TOTAL ACTIVE STREAMS</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-mono tracking-tight text-white group-hover:text-indigo-400 transition-colors">
                    {totalStreams.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono flex items-center gap-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse-ring mr-1 inline-block"></span>
                    LIVE
                  </span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                <Activity className="w-5 h-5 animate-pulse" />
              </div>
            </div>

            {/* Counter 2: Avg Inference Latency */}
            <div className="p-4 rounded-xl border border-slate-900 bg-slate-900/20 hover:border-slate-800/80 transition-all flex items-center justify-between group shadow-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 font-mono tracking-wider font-semibold">AVG INFERENCE LATENCY</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-mono tracking-tight text-white group-hover:text-amber-400 transition-colors">
                    {avgLatency}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">ms</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
                <Cpu className="w-5 h-5" />
              </div>
            </div>

            {/* Counter 3: Active Anomalies Flagged */}
            <div className="p-4 rounded-xl border border-slate-900 bg-slate-900/20 hover:border-slate-800/80 transition-all flex items-center justify-between group shadow-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 font-mono tracking-wider font-semibold">ACTIVE ANOMALIES FLAGGED</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-mono tracking-tight text-rose-500 glow-text-rose">
                    {anomaliesFlagged}
                  </span>
                  <span className="text-[10px] text-rose-400 font-mono">FLAGGED</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <ShieldAlert className="w-5 h-5" />
              </div>
            </div>

            {/* Counter 4: AI Model Accuracy */}
            <div className="p-4 rounded-xl border border-slate-900 bg-slate-900/20 hover:border-slate-800/80 transition-all flex items-center justify-between group shadow-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 font-mono tracking-wider font-semibold">DETECTION ACCURACY</p>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-mono tracking-tight text-emerald-400 glow-text-emerald">
                    {accuracy}%
                  </span>
                  <span className="text-[10px] text-emerald-500 font-mono font-semibold">OPTIMAL</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

          </div>
        </section>

        {/* 🔀 TWO-COLUMN GRID LAYOUT */}
        {activeSidebar === 'live-stream' ? (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
            
            {/* ⬅️ LEFT COLUMN: Threat Stream Table (65% width) */}
            <section className="flex-1 flex flex-col border-r border-slate-900 overflow-hidden bg-slate-950">
              
              {/* Table search & filter controls */}
              <div className="p-6 border-b border-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 bg-slate-950/60 backdrop-blur-md">
                
                {/* Search query box */}
                <div className="relative max-w-sm w-full">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by ID, Player, Platform or Cheat..."
                    className="w-full bg-slate-900/60 border border-slate-800/80 focus:border-indigo-500/50 rounded-lg pl-10 pr-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/30 transition-all font-mono"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Status Tab buttons */}
                <div className="flex flex-wrap gap-1.5 p-1 bg-slate-900/40 border border-slate-900 rounded-lg shrink-0">
                  <button
                    onClick={() => setStatusFilter('All')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold font-mono transition-all ${
                      statusFilter === 'All'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    All ({allCount})
                  </button>
                  <button
                    onClick={() => setStatusFilter('Critical')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold font-mono transition-all flex items-center gap-1.5 ${
                      statusFilter === 'Critical'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-rose-400'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                    Critical ({criticalCount})
                  </button>
                  <button
                    onClick={() => setStatusFilter('Warning')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold font-mono transition-all flex items-center gap-1.5 ${
                      statusFilter === 'Warning'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-amber-400'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                    Warning ({warningCount})
                  </button>
                  <button
                    onClick={() => setStatusFilter('Healthy')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold font-mono transition-all flex items-center gap-1.5 ${
                      statusFilter === 'Healthy'
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'text-slate-400 hover:text-emerald-400'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    Healthy ({healthyCount})
                  </button>
                </div>
              </div>

              {/* Stream Feed Table */}
              <div className="flex-1 overflow-y-auto px-6 py-4">
                {filteredThreats.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center border border-dashed border-slate-900 rounded-xl p-8 text-center bg-slate-900/10">
                    <SlidersHorizontal className="w-8 h-8 text-slate-700 mb-3" />
                    <p className="text-slate-400 text-sm font-semibold font-mono">No Active Streams Found</p>
                    <p className="text-xs text-slate-500 mt-1 max-w-xs leading-normal">
                      Adjust your search query or status filter criteria to display logs in this view.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-separate border-spacing-y-2">
                      <thead>
                        <tr className="text-slate-500 font-mono text-[10px] tracking-wider uppercase font-bold px-4 pb-2">
                          <th className="pb-3 pl-4">Player ID</th>
                          <th className="pb-3">Platform</th>
                          <th className="pb-3">Cheat Profile</th>
                          <th className="pb-3">Anomaly Score</th>
                          <th className="pb-3">Status</th>
                          <th className="pb-3 pr-4 text-right">Interactive Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredThreats.map(threat => {
                          const isSelected = selectedThreat && selectedThreat.id === threat.id;
                          
                          // Determine border color based on status
                          let borderClass = "border-slate-900/60";
                          let hoverBg = "hover:bg-slate-900/20";
                          
                          if (isSelected) {
                            borderClass = "border-indigo-600 shadow-[0_0_15px_rgba(99,102,241,0.15)]";
                            hoverBg = "bg-indigo-950/20";
                          } else {
                            if (threat.status === 'Critical') {
                              hoverBg = "hover:bg-rose-950/10";
                            } else if (threat.status === 'Warning') {
                              hoverBg = "hover:bg-amber-950/10";
                            } else if (threat.status === 'Healthy') {
                              hoverBg = "hover:bg-emerald-950/10";
                            }
                          }

                          return (
                            <tr
                              key={threat.id}
                              onClick={() => setSelectedThreat(threat)}
                              className={`cursor-pointer transition-all duration-150 rounded-lg border bg-slate-900/30 group ${borderClass} ${hoverBg}`}
                              style={{ display: 'table-row' }}
                            >
                              
                              {/* Player ID & Name */}
                              <td className="py-3.5 pl-4 rounded-l-lg border-y border-l border-inherit">
                                <div className="flex items-center gap-3">
                                  <div className="w-8 h-8 rounded-lg bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-300 font-mono text-xs font-semibold shrink-0 group-hover:border-indigo-500/40 transition-colors">
                                    <User className="w-4 h-4 text-slate-400 group-hover:text-indigo-400 transition-colors" />
                                  </div>
                                  <div>
                                    <p className="font-mono text-xs font-bold text-white group-hover:text-indigo-300 transition-colors flex items-center gap-1.5">
                                      {threat.player}
                                    </p>
                                    <span className="text-[10px] text-slate-500 font-mono tracking-wider">{threat.id}</span>
                                  </div>
                                </div>
                              </td>

                              {/* Platform Badge */}
                              <td className="py-3.5 border-y border-inherit">
                                <span className={`text-[10px] font-bold font-mono px-2 py-1 rounded border tracking-wider shrink-0 ${
                                  threat.platform === 'Esports_IN'
                                    ? 'bg-blue-950/40 border-blue-500/30 text-blue-400'
                                    : threat.platform === 'RMG_Rummy'
                                    ? 'bg-fuchsia-950/40 border-fuchsia-500/30 text-fuchsia-400'
                                    : threat.platform === 'Exam_Portal'
                                    ? 'bg-amber-950/40 border-amber-500/30 text-amber-400'
                                    : threat.platform === 'Blitz_Chess'
                                    ? 'bg-purple-950/40 border-purple-500/30 text-purple-400'
                                    : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-400'
                                }`}>
                                  {threat.platform}
                                </span>
                              </td>

                              {/* Cheat Profile Type */}
                              <td className="py-3.5 border-y border-inherit">
                                <div className="flex items-center gap-2">
                                  <span className={`w-1.5 h-1.5 rounded-full ${
                                    threat.status === 'Critical' 
                                      ? 'bg-rose-500' 
                                      : threat.status === 'Warning' 
                                      ? 'bg-amber-500' 
                                      : threat.status === 'Healthy' 
                                      ? 'bg-emerald-500'
                                      : 'bg-cyan-500'
                                  }`}></span>
                                  <span className="text-xs font-medium font-sans text-slate-200">
                                    {threat.cheatType}
                                  </span>
                                </div>
                              </td>

                              {/* Anomaly Score and visual score bar */}
                              <td className="py-3.5 border-y border-inherit w-36">
                                <div className="space-y-1 pr-4">
                                  <div className="flex justify-between items-center text-[10px] font-mono font-bold text-slate-400">
                                    <span>Score</span>
                                    <span className={`${
                                      threat.anomalyScore >= 75 
                                        ? 'text-rose-500 glow-text-rose' 
                                        : threat.anomalyScore >= 40 
                                        ? 'text-amber-500 glow-text-amber' 
                                        : 'text-emerald-400 glow-text-emerald'
                                    }`}>{threat.anomalyScore}%</span>
                                  </div>
                                  <div className="w-full h-1.5 rounded bg-slate-800 overflow-hidden border border-slate-700/30">
                                    <div
                                      className={`h-full transition-all duration-300 rounded ${
                                        threat.anomalyScore >= 75
                                          ? 'bg-gradient-to-r from-rose-600 to-rose-400 glow-rose'
                                          : threat.anomalyScore >= 40
                                          ? 'bg-gradient-to-r from-amber-600 to-amber-400 glow-amber'
                                          : 'bg-gradient-to-r from-emerald-600 to-emerald-400 glow-emerald'
                                      }`}
                                      style={{ width: `${threat.anomalyScore}%` }}
                                    ></div>
                                  </div>
                                </div>
                              </td>

                              {/* Live Status Pill badge */}
                              <td className="py-3.5 border-y border-inherit">
                                <span className={`text-[10px] font-bold font-mono px-2 py-0.5 rounded-full border flex items-center justify-center w-max ${
                                  threat.status === 'Critical'
                                    ? 'bg-rose-950/40 border-rose-500/40 text-rose-400'
                                    : threat.status === 'Warning'
                                    ? 'bg-amber-950/40 border-amber-500/40 text-amber-400'
                                    : threat.status === 'Healthy'
                                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                                    : threat.status === 'Isolated'
                                    ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-400'
                                    : threat.status === 'Flagged'
                                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-500'
                                    : 'bg-rose-950/50 border-rose-700/30 text-rose-700 line-through' // Blocked
                                }`}>
                                  {threat.status}
                                </span>
                              </td>

                              {/* Interactive Actions column */}
                              <td className="py-3.5 pr-4 rounded-r-lg border-y border-r border-inherit text-right" onClick={(e) => e.stopPropagation()}>
                                <div className="flex justify-end gap-1.5">
                                  
                                  {/* ISOLATE Button */}
                                  <button
                                    onClick={() => handleAction(threat.id, 'ISOLATE')}
                                    disabled={threat.status === 'Isolated' || threat.status === 'Blocked'}
                                    title="Isolate session to Sandbox Sandbox environment"
                                    className={`px-2 py-1 text-[10px] font-semibold font-mono rounded border transition-all ${
                                      threat.status === 'Isolated'
                                        ? 'bg-cyan-950/60 border-cyan-800 text-cyan-600 cursor-not-allowed'
                                        : threat.status === 'Blocked'
                                        ? 'opacity-30 cursor-not-allowed border-slate-800 text-slate-500'
                                        : 'bg-slate-900/60 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/15 hover:border-cyan-400'
                                    }`}
                                  >
                                    [ISOLATE]
                                  </button>

                                  {/* FLAG Button */}
                                  <button
                                    onClick={() => handleAction(threat.id, 'FLAG')}
                                    disabled={threat.status === 'Flagged' || threat.status === 'Blocked'}
                                    title="Add alert flag to stream analysis"
                                    className={`px-2 py-1 text-[10px] font-semibold font-mono rounded border transition-all ${
                                      threat.status === 'Flagged'
                                        ? 'bg-amber-950/60 border-amber-800 text-amber-600 cursor-not-allowed'
                                        : threat.status === 'Blocked'
                                        ? 'opacity-30 cursor-not-allowed border-slate-800 text-slate-500'
                                        : 'bg-slate-900/60 border-amber-500/30 text-amber-400 hover:bg-amber-500/15 hover:border-amber-400'
                                    }`}
                                  >
                                    [FLAG]
                                  </button>

                                  {/* BLOCK Button */}
                                  <button
                                    onClick={() => handleAction(threat.id, 'BLOCK')}
                                    disabled={threat.status === 'Blocked'}
                                    title="Terminate socket connection & ban player"
                                    className={`px-2 py-1 text-[10px] font-semibold font-mono rounded border transition-all ${
                                      threat.status === 'Blocked'
                                        ? 'bg-rose-950/60 border-rose-800 text-rose-600 cursor-not-allowed'
                                        : 'bg-slate-900/60 border-rose-500/30 text-rose-400 hover:bg-rose-500/15 hover:border-rose-400'
                                    }`}
                                  >
                                    [BLOCK]
                                  </button>

                                </div>
                              </td>

                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Kafka Pipeline Telemetry Footer */}
              <div className="h-12 border-t border-slate-900 px-6 flex items-center justify-between bg-slate-950 shrink-0 font-mono text-[10px] text-slate-500">
                <div className="flex items-center gap-2">
                  <Server className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                  <span>KAVACH MONITOR ID: 17A-NODE42</span>
                  <span className="h-3 w-px bg-slate-800"></span>
                  <span>BUFFER DUMP STATUS: NORMAL</span>
                </div>
                <div>
                  <span>LOAD: 0.12% | RAM: 1.2 GB / 8.0 GB</span>
                </div>
              </div>

            </section>

            {/* ➡️ RIGHT COLUMN: Live Threat Matrix Detail & Timeline (35% width) */}
            <section className="w-full lg:w-96 shrink-0 bg-slate-950/40 backdrop-blur-md flex flex-col overflow-y-auto">
              
              {/* Sidebar Detail Card Header */}
              <div className="p-6 border-b border-slate-900 bg-slate-950/60 backdrop-blur-sm shrink-0">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-mono font-bold tracking-widest text-slate-500 uppercase">Selected Inspect Target</span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                    selectedThreat ? (
                      selectedThreat.status === 'Critical'
                        ? 'bg-rose-950/30 border-rose-500/40 text-rose-400 glow-rose'
                        : selectedThreat.status === 'Warning'
                        ? 'bg-amber-950/30 border-amber-500/40 text-amber-400 glow-amber'
                        : selectedThreat.status === 'Healthy'
                        ? 'bg-emerald-950/30 border-emerald-500/40 text-emerald-400 glow-emerald'
                        : 'bg-cyan-950/30 border-cyan-500/40 text-cyan-400'
                    ) : 'bg-slate-900 text-slate-400 border-slate-800'
                  }`}>
                    {selectedThreat ? selectedThreat.status : 'N/A'}
                  </span>
                </div>

                {selectedThreat ? (
                  <>
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-300 font-mono text-lg font-bold shrink-0">
                        {selectedThreat.player ? selectedThreat.player.charAt(0) : "K"}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-mono text-sm font-bold text-white tracking-wide truncate">{selectedThreat.player}</h3>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">Session ID: {selectedThreat.id}</p>
                        <p className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 mt-1.5">
                          <span className="text-slate-600">IP Loc:</span>
                          <Globe className="w-3 h-3 text-slate-500" />
                          <span>{selectedThreat.platform === 'Esports_IN' ? 'Singapore / SG' : 'Mumbai / IN'}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-slate-900/60 grid grid-cols-2 gap-3 text-[10px] font-mono">
                      <div>
                        <span className="text-slate-500 block">CLIENT PLATFORM</span>
                        <span className="text-slate-300 mt-0.5 block">{selectedThreat.platformInfo}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">LAST CONTACT TIME</span>
                        <span className="text-slate-300 mt-0.5 block">{selectedThreat.timestamp}</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="text-slate-500 text-xs font-mono py-4 text-center">
                    Select a threat row to inspect detailed metrics
                  </div>
                )}
              </div>

              {/* Detail body panels */}
              {selectedThreat && (
                <div className="p-6 space-y-6 flex-1">
                  
                  {/* 1. Behavioral Discrepancy Matrix */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-900 pb-2">
                      <Sliders className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-mono font-bold tracking-widest text-slate-400 uppercase">Behavioral Discrepancy Matrix</span>
                    </div>

                    <div className="space-y-3.5">
                      
                      {/* Meter 1: Input Synchronization */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-slate-400 flex items-center gap-1.5">
                            <Keyboard className="w-3.5 h-3.5 text-slate-500" />
                            Input Sync Interval
                          </span>
                          <span className={`font-bold ${selectedThreat.metrics.inputSync >= 70 ? 'text-amber-400' : 'text-slate-300'}`}>
                            {selectedThreat.metrics.inputSync}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded bg-slate-900 overflow-hidden border border-slate-800/80">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-500 rounded"
                            style={{ width: `${selectedThreat.metrics.inputSync}%` }}
                          ></div>
                        </div>
                        <span className="text-[9px] text-slate-500 font-mono tracking-wide block">
                          {selectedThreat.metrics.inputSync >= 70 
                            ? "⚠️ High rhythm correlation. Suspected keyboard click automation."
                            : "✓ Organic intervals. Biometric validation consistent."
                          }
                        </span>
                      </div>

                      {/* Meter 2: Network Telemetry */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-slate-400 flex items-center gap-1.5">
                            <Wifi className="w-3.5 h-3.5 text-slate-500" />
                            Network Jitter/Lag Variance
                          </span>
                          <span className={`font-bold ${selectedThreat.metrics.networkTelemetry >= 70 ? 'text-rose-500' : 'text-slate-300'}`}>
                            {selectedThreat.metrics.networkTelemetry}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded bg-slate-900 overflow-hidden border border-slate-800/80">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-rose-500 transition-all duration-500 rounded"
                            style={{ width: `${selectedThreat.metrics.networkTelemetry}%` }}
                          ></div>
                        </div>
                        <span className="text-[9px] text-slate-500 font-mono tracking-wide block">
                          {selectedThreat.metrics.networkTelemetry >= 70
                            ? "🚫 Dynamic packet jitter anomalies flagged. High ping spoof probability."
                            : "✓ Normal data throughput delay. Jitter limits under 15ms."
                          }
                        </span>
                      </div>

                      {/* Meter 3: Micro-Movements Variance */}
                      <div className="space-y-1">
                        <div className="flex justify-between text-xs font-mono">
                          <span className="text-slate-400 flex items-center gap-1.5">
                            <MousePointer className="w-3.5 h-3.5 text-slate-500" />
                            Micro-Movement Angular Jolt
                          </span>
                          <span className={`font-bold ${selectedThreat.metrics.microMovements >= 70 ? 'text-rose-500 glow-text-rose' : 'text-slate-300'}`}>
                            {selectedThreat.metrics.microMovements}%
                          </span>
                        </div>
                        <div className="w-full h-2 rounded bg-slate-900 overflow-hidden border border-slate-800/80">
                          <div
                            className="h-full bg-gradient-to-r from-indigo-500 to-rose-600 transition-all duration-500 rounded"
                            style={{ width: `${selectedThreat.metrics.microMovements}%` }}
                          ></div>
                        </div>
                        <span className="text-[9px] text-slate-500 font-mono tracking-wide block">
                          {selectedThreat.metrics.microMovements >= 70
                            ? "🚫 Non-linear path snap detected. Model flags sub-tick angular snap."
                            : "✓ Mouse trajectory curve curvature conforms to organic human path."
                          }
                        </span>
                      </div>

                    </div>
                  </div>

                  {/* 2. Detailed Anomaly Timeline */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 border-b border-slate-900 pb-2">
                      <Terminal className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-mono font-bold tracking-widest text-slate-400 uppercase">Detailed Anomaly Timeline</span>
                    </div>

                    <div className="relative border-l border-slate-800 pl-4 ml-1 space-y-4">
                      {selectedThreat.timeline && selectedThreat.timeline.map((event, index) => (
                        <div key={index} className="relative group">
                          
                          {/* Bullet indicators based on severity */}
                          <span className={`absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full border border-slate-950 ${
                            event.severity === 'error'
                              ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.6)]'
                              : event.severity === 'warn'
                              ? 'bg-amber-500'
                              : 'bg-indigo-500'
                          }`}></span>

                          <div className="text-[10px] font-mono text-slate-500 flex items-center justify-between">
                            <span>{event.time}</span>
                            <span className={`font-semibold uppercase ${
                              event.severity === 'error' ? 'text-rose-500' : event.severity === 'warn' ? 'text-amber-500' : 'text-indigo-400'
                            }`}>{event.severity}</span>
                          </div>
                          <p className="text-xs mt-1 text-slate-300 font-sans font-medium leading-relaxed">
                            {event.event}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 3. System Flags HUD Panel */}
                  <div className="p-4 rounded-lg bg-slate-900/40 border border-slate-900 space-y-2">
                    <span className="text-[10px] font-mono text-slate-500 tracking-wider block font-bold">ACTIVE PIPELINE FLAGS</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedThreat.flags && selectedThreat.flags.map((flag, idx) => (
                        <span key={idx} className="text-[9px] font-mono px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-slate-400 hover:border-slate-700 transition-colors cursor-help">
                          {flag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* 4. Threat Action Suite */}
                  <div className="pt-4 border-t border-slate-900/60 space-y-3">
                    <span className="text-xs font-mono font-bold tracking-widest text-slate-400 uppercase block">Terminal Action Panel</span>
                    <div className="grid grid-cols-3 gap-2">
                      
                      {/* ISOLATE */}
                      <button
                        onClick={() => handleAction(selectedThreat.id, 'ISOLATE')}
                        disabled={selectedThreat.status === 'Isolated' || selectedThreat.status === 'Blocked'}
                        className={`py-2 px-3 text-xs font-bold font-mono rounded border flex flex-col items-center justify-center gap-1 transition-all ${
                          selectedThreat.status === 'Isolated'
                            ? 'bg-cyan-950/40 border-cyan-800 text-cyan-600 cursor-not-allowed'
                            : selectedThreat.status === 'Blocked'
                            ? 'opacity-30 cursor-not-allowed border-slate-900 text-slate-600'
                            : 'bg-cyan-600/10 border-cyan-500/20 text-cyan-400 hover:bg-cyan-500/20 hover:border-cyan-400'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>ISOLATE</span>
                      </button>

                      {/* FLAG */}
                      <button
                        onClick={() => handleAction(selectedThreat.id, 'FLAG')}
                        disabled={selectedThreat.status === 'Flagged' || selectedThreat.status === 'Blocked'}
                        className={`py-2 px-3 text-xs font-bold font-mono rounded border flex flex-col items-center justify-center gap-1 transition-all ${
                          selectedThreat.status === 'Flagged'
                            ? 'bg-amber-950/40 border-amber-800 text-amber-600 cursor-not-allowed'
                            : selectedThreat.status === 'Blocked'
                            ? 'opacity-30 cursor-not-allowed border-slate-900 text-slate-600'
                            : 'bg-amber-600/10 border-amber-500/20 text-amber-400 hover:bg-amber-500/20 hover:border-amber-400'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>FLAG</span>
                      </button>

                      {/* BLOCK */}
                      <button
                        onClick={() => handleAction(selectedThreat.id, 'BLOCK')}
                        disabled={selectedThreat.status === 'Blocked'}
                        className={`py-2 px-3 text-xs font-bold font-mono rounded border flex flex-col items-center justify-center gap-1 transition-all ${
                          selectedThreat.status === 'Blocked'
                            ? 'bg-rose-950/40 border-rose-800 text-rose-600 cursor-not-allowed'
                            : 'bg-rose-600/10 border-rose-500/20 text-rose-400 hover:bg-rose-500/20 hover:border-rose-400'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>BLOCK</span>
                      </button>

                    </div>
                  </div>

                </div>
              )}
            </section>

          </div>
        ) : (
          /* 🛠️ Mock Settings/Model Configuration screens */
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-950">
            <div className="max-w-md w-full border border-slate-900 bg-slate-900/20 rounded-xl p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-lg bg-indigo-500/10 border border-indigo-500/25 flex items-center justify-center text-indigo-400 mx-auto">
                <Settings className="w-6 h-6 animate-spin" style={{ animationDuration: '3s' }} />
              </div>
              <div className="space-y-1">
                <h3 className="font-mono text-sm font-bold text-white tracking-wider uppercase">
                  {activeSidebar === 'models' && "Model Weights & Training Monitor"}
                  {activeSidebar === 'rules' && "Dynamic Rules Engine Configuration"}
                  {activeSidebar === 'settings' && "Platform Dashboard Integrations"}
                </h3>
                <p className="text-xs text-slate-400 font-sans leading-normal">
                  You are viewing a sub-panel in the anticheat suite dashboard. Model configurations and rule settings can be adjusted using YAML payloads in production.
                </p>
              </div>
              <button
                onClick={() => setActiveSidebar('live-stream')}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 transition-colors text-white font-mono text-xs font-bold rounded-lg shadow-md shadow-indigo-600/20"
              >
                <span>Return to Live Stream HUD</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
