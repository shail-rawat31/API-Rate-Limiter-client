import React, { useState, useEffect, useRef } from 'react';
import { 
  Send, 
  Terminal, 
  Play, 
  Square, 
  Zap, 
  Sparkles,
  Info,
  Key,
  ShieldCheck,
  ShieldAlert
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card';
import RateLimitVisualizer from './RateLimitVisualizer';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import type { ApiKeyItem } from './ApiKeys';

interface SystemStats {
  total: number;
  allowed: number;
  blocked: number;
  blockedRate: number;
  activeAlgorithm: string;
  config: any;
  storeConnected: boolean;
  storeType: string;
  dbType: string;
}

interface ApiSimulatorProps {
  systemStats: SystemStats | null;
  lastRequestEvent: any;
}

interface SimulatedRequestLog {
  id: string;
  timestamp: Date;
  endpoint: string;
  userIp: string;
  algorithm: string;
  status: 'allowed' | 'blocked';
  remaining: number;
  limit: number;
  responseTimeMs: number;
  retryAfter: number;
  keyTier?: string;
}

const CLIENT_PRESETS = [
  { label: 'STANDARD CLIENT', value: '192.168.1.50' },
  { label: 'CRAWLER AGENT', value: '198.51.100.8' },
  { label: 'MALICIOUS ACTOR', value: '203.0.113.220' }
];

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const ApiSimulator: React.FC<ApiSimulatorProps> = ({ 
  systemStats,
  lastRequestEvent
}) => {
  const { token } = useAuth();
  const [endpoint, setEndpoint] = useState<string>('/api/products');
  const [customEndpoint, setCustomEndpoint] = useState<string>('');
  
  const [clientId, setClientId] = useState<string>('192.168.1.50');
  const [customClientId, setCustomClientId] = useState<string>('');

  // API Key Simulation Mode
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [selectedApiKey, setSelectedApiKey] = useState<string>('');
  
  const [burstCount, setBurstCount] = useState<number>(10);
  const [burstInterval, setBurstInterval] = useState<number>(100);
  const [isBursting, setIsBursting] = useState<boolean>(false);
  
  const [autoFireRate, setAutoFireRate] = useState<number>(1);
  const [isAutoFiring, setIsAutoFiring] = useState<boolean>(false);
  
  const [recentLogs, setRecentLogs] = useState<SimulatedRequestLog[]>([]);
  const [lastResponse, setLastResponse] = useState<any>(null);
  const [lastVisualizerState, setLastVisualizerState] = useState<any>(null);

  const autoFireRef = useRef<any>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!token) return;
    fetch(`${API_BASE}/api/keys`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(res => res.json())
      .then(data => {
        if (data.keys) {
          setApiKeys(data.keys.filter((k: ApiKeyItem) => !k.revoked));
        }
      })
      .catch(() => {});
  }, [token]);

  const getActiveEndpoint = () => customEndpoint.trim() || endpoint;
  const getActiveClient = () => customClientId.trim() || clientId;

  const triggerSimulateRequest = async (): Promise<boolean> => {
    const activeRoute = getActiveEndpoint();
    const activeClient = getActiveClient();
    
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (selectedApiKey) {
      headers['x-api-key'] = selectedApiKey;
    }

    try {
      const res = await fetch(`${API_BASE}/api/simulate`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          endpoint: activeRoute,
          ip: activeClient,
          apiKey: selectedApiKey || undefined,
        })
      });

      const data = await res.json();
      
      const responseLog: SimulatedRequestLog = {
        id: data._id || Math.random().toString(36).substring(2, 9),
        timestamp: new Date(),
        endpoint: activeRoute,
        userIp: activeClient,
        algorithm: systemStats?.activeAlgorithm || 'fixed_window',
        status: res.ok ? 'allowed' : 'blocked',
        remaining: data.remaining,
        limit: data.limit,
        responseTimeMs: data.responseTimeMs || 8,
        retryAfter: data.retryAfter || 0,
        keyTier: data.keyTier,
      };

      setRecentLogs(prev => [responseLog, ...prev.slice(0, 19)]);
      
      setLastResponse({
        status: res.status,
        statusText: res.status === 200 ? '200 OK' : `${res.status} ${data.error || 'Rate Limited'}`,
        headers: {
          'x-ratelimit-limit': res.headers.get('X-RateLimit-Limit'),
          'x-ratelimit-remaining': res.headers.get('X-RateLimit-Remaining'),
          'x-ratelimit-reset': res.headers.get('X-RateLimit-Reset'),
          'x-ratelimit-algorithm': res.headers.get('X-RateLimit-Algorithm'),
          'retry-after': res.headers.get('Retry-After') || '-'
        },
        body: data
      });

      if (data.state) {
        setLastVisualizerState(data.state);
      } else if (data.rateLimit?.state) {
        setLastVisualizerState(data.rateLimit.state);
      }

      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  const handleBurstMode = async () => {
    if (isBursting) return;
    setIsBursting(true);
    toast(`Launching stress-test burst: firing ${burstCount} requests...`, 'info');

    let allowed = 0;
    let blocked = 0;

    for (let i = 0; i < burstCount; i++) {
      const result = await triggerSimulateRequest();
      if (result) allowed++;
      else blocked++;
      
      if (burstInterval > 0 && i < burstCount - 1) {
        await new Promise(resolve => setTimeout(resolve, burstInterval));
      }
    }

    toast(`Stress-test completed! Passed: ${allowed}, Throttled: ${blocked}`, blocked > 0 ? 'warning' : 'success');
    setIsBursting(false);
  };

  const handleToggleAutoFire = () => {
    if (isAutoFiring) {
      if (autoFireRef.current) clearInterval(autoFireRef.current);
      setIsAutoFiring(false);
      toast('Traffic streaming halted', 'info');
    } else {
      setIsAutoFiring(true);
      toast(`Starting continuous traffic stream: ${autoFireRate} req/sec`, 'success');
      
      const intervalMs = 1000 / autoFireRate;
      autoFireRef.current = setInterval(() => {
        triggerSimulateRequest();
      }, intervalMs);
    }
  };

  useEffect(() => {
    if (isAutoFiring) {
      if (autoFireRef.current) clearInterval(autoFireRef.current);
      const intervalMs = 1000 / autoFireRate;
      autoFireRef.current = setInterval(() => {
        triggerSimulateRequest();
      }, intervalMs);
    }
  }, [autoFireRate, isAutoFiring]);

  useEffect(() => {
    return () => {
      if (autoFireRef.current) clearInterval(autoFireRef.current);
    };
  }, []);

  useEffect(() => {
    if (lastRequestEvent && lastRequestEvent.userIp === getActiveClient() && lastRequestEvent.endpoint === getActiveEndpoint()) {
      if (lastRequestEvent.state) {
        setLastVisualizerState(lastRequestEvent.state);
      }
    }
  }, [lastRequestEvent]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="pb-6 border-b-3 border-[var(--border-color)]">
        <h1 className="text-3xl font-black text-[var(--text-primary)] tracking-[0.08em] uppercase flex items-center gap-3">
          <Zap className="h-7 w-7 text-[var(--accent-lime)]" />
          API TRAFFIC SIMULATOR
        </h1>
        <p className="text-[var(--text-muted)] text-xs font-mono uppercase tracking-widest mt-2">
          Simulate incoming calls, stress-test limits in burst mode, and test API Key Tier presets.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left column: controls */}
        <div className="lg:col-span-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>SIMULATOR ENVIRONMENT</CardTitle>
              <CardDescription>Determine query endpoints, client identifiers, and API Key Tiers</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Route */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)] font-mono">
                  API ENDPOINT TARGET
                </label>
                <select
                  value={endpoint}
                  onChange={(e) => {
                    setEndpoint(e.target.value);
                    setCustomEndpoint('');
                  }}
                  className="input-brutal w-full"
                >
                  <option value="/api/products">GET /api/products (Product Catalog)</option>
                  <option value="/api/login">POST /api/login (Authentication)</option>
                  <option value="/api/search">GET /api/search (Search Catalog)</option>
                </select>
                <input 
                  type="text" 
                  placeholder="Or override with custom route..."
                  value={customEndpoint}
                  onChange={(e) => setCustomEndpoint(e.target.value)}
                  className="input-brutal w-full"
                />
              </div>

              {/* API Key Selection Dropdown */}
              <div className="space-y-2 pt-2 border-t-2 border-dashed border-[var(--border-color)]">
                <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--accent-lime)] font-mono flex items-center justify-between">
                  <span className="flex items-center space-x-1">
                    <Key className="w-3.5 h-3.5" />
                    <span>AUTHENTICATE AS API KEY (TIER PRESETS)</span>
                  </span>
                  {selectedApiKey && (
                    <span className="text-[9px] bg-[var(--accent-lime)] text-black px-1.5 py-0.5 font-bold">ACTIVE</span>
                  )}
                </label>
                
                <select
                  value={selectedApiKey}
                  onChange={(e) => setSelectedApiKey(e.target.value)}
                  className="input-brutal w-full text-xs font-mono font-bold"
                >
                  <option value="">None (Default Global Config Limits)</option>
                  {apiKeys.map((k) => (
                    <option key={k.id} value={k.keyPrefix}>
                      {k.label} — {k.tier.toUpperCase()} TIER ({k.keyPrefix})
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Or paste secret raw API key (sk_live_...)"
                  value={selectedApiKey}
                  onChange={(e) => setSelectedApiKey(e.target.value)}
                  className="input-brutal w-full"
                />
              </div>

              {/* Client Presets */}
              <div className="space-y-2 pt-2 border-t-2 border-dashed border-[var(--border-color)]">
                <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)] font-mono block">
                  SIMULATED CLIENT IP
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CLIENT_PRESETS.map(preset => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => {
                        setClientId(preset.value);
                        setCustomClientId('');
                      }}
                      className={`px-2 py-2 text-[9px] font-bold font-mono uppercase tracking-wider border-2 text-center transition-all duration-100 ${
                        clientId === preset.value && !customClientId
                          ? 'bg-[var(--accent-lime)] border-black text-black shadow-[2px_2px_0px_#000]'
                          : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input 
                  type="text" 
                  placeholder="Or enter custom IP address..."
                  value={customClientId}
                  onChange={(e) => setCustomClientId(e.target.value)}
                  className="input-brutal w-full"
                />
              </div>
            </CardContent>
          </Card>

          {/* Trigger methods */}
          <Card>
            <CardHeader>
              <CardTitle>REQUEST CONTROLLERS</CardTitle>
              <CardDescription>Generate individual requests or automate stress runs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  disabled={isBursting || isAutoFiring}
                  onClick={triggerSimulateRequest}
                  className="btn-brutal-accent flex items-center justify-center gap-2 py-3.5 text-xs font-mono font-bold disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  SINGLE REQUEST
                </button>

                <button
                  type="button"
                  onClick={handleToggleAutoFire}
                  disabled={isBursting}
                  className={`btn-brutal flex items-center justify-center gap-2 py-3.5 text-xs font-mono font-bold ${
                    isAutoFiring
                      ? 'bg-[var(--accent-pink)] border-black text-white'
                      : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-primary)]'
                  }`}
                >
                  {isAutoFiring ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {isAutoFiring ? 'HALT FIRE' : 'AUTO-FIRE'}
                </button>
              </div>

              {/* Stress config */}
              <div className="pt-4 border-t-2 border-[var(--border-color)] space-y-4 font-mono">
                <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.15em] block">
                  STRESS CONFIGURATION PANEL
                </span>
                
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold font-mono">
                    <span className="text-[var(--text-primary)]">AUTO-FIRE VELOCITY</span>
                    <span className="text-[var(--accent-lime)]">{autoFireRate} REQS/SEC</span>
                  </div>
                  <input 
                    type="range" min="0.5" max="10.0" step="0.5" 
                    value={autoFireRate}
                    onChange={(e) => setAutoFireRate(Number(e.target.value))}
                    className="w-full"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.15em] block">
                      BURST COUNT (N)
                    </label>
                    <input 
                      type="number" min="5" max="50" 
                      value={burstCount}
                      onChange={(e) => setBurstCount(Math.min(50, Number(e.target.value)))}
                      className="input-brutal w-full"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-[0.15em] block">
                      GAP DURATION (MS)
                    </label>
                    <input 
                      type="number" min="50" max="1000" step="50" 
                      value={burstInterval}
                      onChange={(e) => setBurstInterval(Number(e.target.value))}
                      className="input-brutal w-full"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBursting || isAutoFiring}
                  onClick={handleBurstMode}
                  className="btn-brutal w-full py-3.5 text-xs font-bold uppercase bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--accent-cyan)] shadow-[3px_3px_0px_var(--shadow-color)] disabled:opacity-50"
                >
                  TRIGGER RAPID BURST STRESS-TEST
                </button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right column: visualizer + logs */}
        <div className="lg:col-span-6 space-y-6">
          {/* Visualizer */}
          <Card>
            <CardHeader>
              <CardTitle>
                <Sparkles className="h-4 w-4 text-[var(--accent-lime)]" />
                ACTIVE STORE VISUALIZER
              </CardTitle>
              <CardDescription>
                Rate-limiting state for IP: <strong className="font-mono text-[var(--text-primary)]">{getActiveClient()}</strong>
              </CardDescription>
            </CardHeader>
            <CardContent className="bg-[var(--bg-primary)] border-2 border-[var(--border-color)] p-2">
              <RateLimitVisualizer 
                algorithm={systemStats?.activeAlgorithm as any || 'fixed_window'}
                state={lastVisualizerState}
                config={systemStats?.config}
              />
            </CardContent>
          </Card>

          {/* Console Feed */}
          <Card className="flex flex-col h-[320px]">
            <CardHeader className="pb-3 mb-0 border-b-2 border-[var(--border-color)] flex flex-row items-center justify-between space-y-0">
              <div className="flex flex-col gap-0.5">
                <CardTitle>
                  <Terminal className="h-4 w-4 text-[var(--text-muted)]" />
                  LOCAL CONSOLE FEED
                </CardTitle>
                <CardDescription>Real-time evaluation log stream</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="flex-grow overflow-y-auto p-3 font-mono text-[11px] space-y-1.5">
              {recentLogs.length > 0 ? (
                recentLogs.map((log) => (
                  <div 
                    key={log.id} 
                    className={`flex items-start justify-between p-2.5 border-2 transition-all duration-100 ${
                      log.status === 'allowed'
                        ? 'bg-[var(--accent-lime)]/10 border-[var(--accent-lime)] text-[var(--text-primary)]'
                        : 'bg-[var(--accent-pink)]/10 border-[var(--accent-pink)] text-[var(--accent-pink)]'
                    }`}
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className={`stamp text-[9px] ${log.status === 'allowed' ? 'stamp-success' : 'stamp-danger'}`}>
                          {log.status === 'allowed' ? 'ALLOW' : 'DENY'}
                        </span>
                        <span className="text-[var(--text-primary)] font-bold">{log.endpoint}</span>
                        {log.keyTier && (
                          <span className="text-[8px] bg-[var(--accent-purple)] text-white px-1 font-bold uppercase">
                            {log.keyTier}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)] flex gap-2">
                        <span>IP: {log.userIp}</span>
                        <span>•</span>
                        <span>{log.responseTimeMs}ms</span>
                      </div>
                    </div>
                    <div className="text-right space-y-0.5 font-bold text-[10px]">
                      <div>REM: {log.remaining}</div>
                      {log.status === 'blocked' && (
                        <div className="text-[var(--accent-pink)]">
                          RETRY: {log.retryAfter}s
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-[var(--text-muted)]">
                  <Info className="h-5 w-5 mb-2" />
                  <p className="font-mono uppercase text-[10px] tracking-wider">Simulator idle. Execute requests to see logs.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ApiSimulator;
