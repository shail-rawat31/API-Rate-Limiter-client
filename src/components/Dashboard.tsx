import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  CheckCircle, 
  ShieldAlert, 
  Settings, 
  ArrowRight, 
  TrendingUp, 
  Server,
  Zap,
  Database
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, CartesianGrid } from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card';
import { useToast } from '../context/ToastContext';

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

interface DashboardProps {
  setActiveTab: (tab: string) => void;
  systemStats: SystemStats | null;
  fetchStats: () => Promise<void>;
  lastRequestEvent: any;
}

interface SparklineData {
  time: number;
  count: number;
}

const ALGO_LABELS: Record<string, { label: string; tag: string; desc: string }> = {
  fixed_window: { label: 'FIXED WINDOW', tag: '[01]', desc: 'Low-overhead boundary epochs.' },
  sliding_window: { label: 'SLIDING WINDOW LOG', tag: '[02]', desc: 'Precision rolling timestamp check.' },
  token_bucket: { label: 'TOKEN BUCKET', tag: '[03]', desc: 'Continuous refill with burst capacity.' },
};

export const Dashboard: React.FC<DashboardProps> = ({ 
  setActiveTab, 
  systemStats, 
  fetchStats,
  lastRequestEvent 
}) => {
  const [sparkline, setSparkline] = useState<SparklineData[]>(() => 
    Array.from({ length: 60 }, (_, i) => ({ time: i, count: 0 }))
  );
  const [quickAlgo, setQuickAlgo] = useState<string>('');
  const [loadingAlgo, setLoadingAlgo] = useState<boolean>(false);
  const { toast } = useToast();

  useEffect(() => {
    if (systemStats) {
      setQuickAlgo(systemStats.activeAlgorithm);
    }
  }, [systemStats]);

  // Rolling sparkline tick (every 1 second, slide data window)
  useEffect(() => {
    const interval = setInterval(() => {
      setSparkline(prev => {
        const next = [...prev.slice(1)];
        next.push({ time: Date.now(), count: 0 });
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Increment current second bucket on incoming websocket request events
  useEffect(() => {
    if (lastRequestEvent) {
      setSparkline(prev => {
        const next = [...prev];
        if (next.length > 0) {
          next[next.length - 1] = {
            ...next[next.length - 1],
            count: next[next.length - 1].count + 1
          };
        }
        return next;
      });
    }
  }, [lastRequestEvent]);

  const handleQuickSwitch = async (algo: string) => {
    if (!systemStats) return;
    setLoadingAlgo(true);
    try {
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...systemStats.config,
          activeAlgorithm: algo
        })
      });
      if (res.ok) {
        setQuickAlgo(algo);
        await fetchStats();
        toast(`Rate limiting algorithm switched to ${algo.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}!`, 'success');
      } else {
        toast('Switching algorithm failed', 'danger');
      }
    } catch (err) {
      console.error(err);
      toast('Network error switching algorithm', 'danger');
    } finally {
      setLoadingAlgo(false);
    }
  };

  const successRate = systemStats && systemStats.total > 0 
    ? ((systemStats.allowed / systemStats.total) * 100).toFixed(1)
    : '100';

  return (
    <div className="space-y-8">
      {/* ════════ HEADER ════════ */}
      <div className="pb-6 border-b-3 border-[#2A2A2A]">
        <h1 className="text-4xl font-bold text-white tracking-[0.08em] uppercase">
          Throttling Overview
        </h1>
        <p className="text-[#888] text-xs font-mono uppercase tracking-widest mt-2">
          Monitor API workload metrics, storage states, and control rate limiter logic.
        </p>
      </div>

      {/* ════════ STAT CARDS ════════ */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Total Requests */}
        <Card className="shadow-[4px_4px_0px_#2A2A2A]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 mb-0">
            <CardDescription>
              TOTAL FIRED REQUESTS
            </CardDescription>
            <div className="h-8 w-8 bg-[#6C5CE7] border-2 border-white flex items-center justify-center">
              <Activity className="h-4 w-4 text-white" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-white tracking-tight font-mono">
              {systemStats?.total ?? 0}
            </div>
            <p className="text-[10px] text-[#888] font-mono uppercase tracking-wider mt-2">
              Sum of all simulated HTTP transactions
            </p>
          </CardContent>
        </Card>

        {/* Allowed */}
        <Card className="shadow-[4px_4px_0px_#1a5c3a]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 mb-0">
            <CardDescription>
              ALLOWED (200 OK)
            </CardDescription>
            <div className="h-8 w-8 bg-[#39FF88] border-2 border-black flex items-center justify-center">
              <CheckCircle className="h-4 w-4 text-black" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-white tracking-tight font-mono">
              {systemStats?.allowed ?? 0}
            </div>
            <div className="mt-2">
              <span className="stamp stamp-success">
                <TrendingUp className="h-3 w-3" />
                {successRate}% SUCCESS RATE
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Throttled */}
        <Card className="shadow-[4px_4px_0px_#5c1a1a]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 mb-0">
            <CardDescription>
              THROTTLED (429 BLOCKED)
            </CardDescription>
            <div className="h-8 w-8 bg-[#FF4433] border-2 border-black flex items-center justify-center">
              <ShieldAlert className="h-4 w-4 text-white" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold text-white tracking-tight font-mono">
              {systemStats?.blocked ?? 0}
            </div>
            <div className="mt-2">
              <span className="stamp stamp-danger">
                {systemStats?.blockedRate ?? '0.0'}% BLOCK RATE
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ════════ SPARKLINE + SYSTEM STATUS ════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Real-time Sparkline */}
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>LIVE TRAFFIC INTENSITY (LAST 60S)</CardTitle>
            <CardDescription>WebSocket event volume spikes in real-time</CardDescription>
          </CardHeader>
          <CardContent className="h-48 pt-4 chart-grid-bg border-2 border-[#1A1A1A]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkline} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.04)" strokeDasharray="" />
                <Area 
                  type="stepAfter" 
                  dataKey="count" 
                  stroke="#6C5CE7" 
                  strokeWidth={3}
                  fillOpacity={0.15}
                  fill="#6C5CE7"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* System State */}
        <Card className="lg:col-span-4 flex flex-col justify-between">
          <CardHeader>
            <CardTitle>SYSTEM SERVICES</CardTitle>
            <CardDescription>Diagnostic connection properties</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 flex-grow justify-center flex flex-col">
            {/* Rate Limiter Store */}
            <div className="flex items-center justify-between p-3 bg-[#0A0A0A] border-2 border-[#2A2A2A]">
              <div className="flex items-center gap-2">
                <span className="led led-accent"></span>
                <Server className="h-4 w-4 text-[#888]" />
                <span className="text-xs font-bold text-[#ccc] uppercase tracking-wider">Rate Limiter Store</span>
              </div>
              <span className={`stamp ${systemStats?.storeConnected ? 'stamp-success' : 'stamp-warning'}`}>
                {systemStats?.storeType === 'RedisStore' ? 'REDIS' : 'MEMORY'}
              </span>
            </div>

            {/* Audit Logs Database */}
            <div className="flex items-center justify-between p-3 bg-[#0A0A0A] border-2 border-[#2A2A2A]">
              <div className="flex items-center gap-2">
                <span className="led led-accent"></span>
                <Database className="h-4 w-4 text-[#888]" />
                <span className="text-xs font-bold text-[#ccc] uppercase tracking-wider">Audit Logs DB</span>
              </div>
              <span className="stamp stamp-accent">
                {systemStats?.dbType || 'JSON FILE'}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ════════ ALGORITHM QUICK SWITCH ════════ */}
      <Card>
        <CardHeader>
          <CardTitle>
            <Zap className="h-4 w-4 text-[#6C5CE7]" />
            QUICK SWITCH LOGIC ENGINE
          </CardTitle>
          <CardDescription>Switch the active global throttling algorithm on the fly</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {(['fixed_window', 'sliding_window', 'token_bucket'] as const).map(algo => {
              const info = ALGO_LABELS[algo];
              const isActive = quickAlgo === algo;
              return (
                <button
                  key={algo}
                  disabled={loadingAlgo || isActive}
                  onClick={() => handleQuickSwitch(algo)}
                  className={`p-5 border-2 text-left flex flex-col justify-between transition-all duration-100 relative ${
                    isActive
                      ? 'bg-[#6C5CE7] border-[#6C5CE7] text-white shadow-[4px_4px_0px_#000]'
                      : 'bg-[#0A0A0A] border-[#2A2A2A] text-[#888] hover:text-white hover:border-[#6C5CE7] hover:shadow-[4px_4px_0px_#6C5CE7]'
                  }`}
                >
                  {/* Spec-sheet index tag */}
                  <span className={`absolute top-2 right-3 font-mono text-[10px] tracking-wider ${isActive ? 'text-white/60' : 'text-[#444]'}`}>
                    {info.tag}
                  </span>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-[0.1em] block mb-1">
                      {info.label}
                    </span>
                    <span className={`text-[10px] font-mono block max-w-[180px] leading-relaxed ${isActive ? 'text-white/70' : 'text-[#666]'}`}>
                      {info.desc}
                    </span>
                  </div>
                  <div className="flex justify-end w-full mt-4">
                    {isActive ? (
                      <span className="stamp stamp-success text-[9px]">ACTIVE ENGINE</span>
                    ) : (
                      <span className="text-[10px] font-bold uppercase flex items-center gap-1 tracking-wider text-[#888] hover:text-white">
                        ACTIVATE
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default Dashboard;
