import React, { useState, useEffect, useRef } from 'react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  Legend
} from 'recharts';
import { 
  RefreshCw, 
  BarChart3, 
  Pause,
  Download,
  Flame,
  FileSpreadsheet,
  FileText
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';

interface TimeSeriesItem {
  timeStart: number;
  timeEnd: number;
  name: string;
  allowed: number;
  blocked: number;
}

interface AnalyticsProps {
  lastRequestEvent: any;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const Analytics: React.FC<AnalyticsProps> = ({ lastRequestEvent }) => {
  const { token } = useAuth();
  const [range, setRange] = useState<string>('5m');
  const [timeSeries, setTimeSeries] = useState<TimeSeriesItem[]>([]);
  const [summary, setSummary] = useState<any>({ total: 0, allowed: 0, blocked: 0, blockedRate: 0 });
  const [endpoints, setEndpoints] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  
  const [compareData, setCompareData] = useState<any[]>([]);
  const [comparing, setComparing] = useState<boolean>(false);
  const [compareSummary, setCompareSummary] = useState<any>(null);

  const [isLive, setIsLive] = useState<boolean>(true);
  const liveIntervalRef = useRef<any>(null);
  const { toast } = useToast();

  const fetchAnalytics = async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const [tsRes, summaryRes, logsRes] = await Promise.all([
        fetch(`${API_BASE}/api/analytics/timeseries?range=${range}`, { headers }),
        fetch(`${API_BASE}/api/analytics/summary`, { headers }),
        fetch(`${API_BASE}/api/logs?limit=200`, { headers })
      ]);

      if (tsRes.ok && summaryRes.ok && logsRes.ok) {
        const tsData = await tsRes.json();
        const summaryData = await summaryRes.json();
        const logsData = await logsRes.json();

        setTimeSeries(tsData);
        setSummary(summaryData);

        const routeCounts: Record<string, { total: number; allowed: number; blocked: number }> = {};
        const clientCounts: Record<string, { total: number; allowed: number; blocked: number }> = {};

        logsData.logs.forEach((log: any) => {
          if (!routeCounts[log.endpoint]) {
            routeCounts[log.endpoint] = { total: 0, allowed: 0, blocked: 0 };
          }
          routeCounts[log.endpoint].total++;
          if (log.status === 'allowed') routeCounts[log.endpoint].allowed++;
          else routeCounts[log.endpoint].blocked++;

          if (!clientCounts[log.userIp]) {
            clientCounts[log.userIp] = { total: 0, allowed: 0, blocked: 0 };
          }
          clientCounts[log.userIp].total++;
          if (log.status === 'allowed') clientCounts[log.userIp].allowed++;
          else clientCounts[log.userIp].blocked++;
        });

        const sortedRoutes = Object.keys(routeCounts).map(route => ({
          name: route,
          total: routeCounts[route].total,
          allowed: routeCounts[route].allowed,
          blocked: routeCounts[route].blocked,
          blockRate: parseFloat(((routeCounts[route].blocked / routeCounts[route].total) * 100).toFixed(1))
        }));
        setEndpoints(sortedRoutes);

        const sortedClients = Object.keys(clientCounts).map(ip => ({
          ip,
          total: clientCounts[ip].total,
          allowed: clientCounts[ip].allowed,
          blocked: clientCounts[ip].blocked,
          blockRate: parseFloat(((clientCounts[ip].blocked / clientCounts[ip].total) * 100).toFixed(1))
        })).sort((a, b) => b.blockRate - a.blockRate).slice(0, 5);
        setClients(sortedClients);
      }
    } catch (err) {
      console.error('Failed loading analytics data:', err);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [range, token]);

  useEffect(() => {
    if (lastRequestEvent && isLive) {
      fetchAnalytics();
    }
  }, [lastRequestEvent]);

  useEffect(() => {
    if (isLive) {
      liveIntervalRef.current = setInterval(() => {
        fetchAnalytics();
      }, 5000);
    } else {
      if (liveIntervalRef.current) clearInterval(liveIntervalRef.current);
    }
    return () => {
      if (liveIntervalRef.current) clearInterval(liveIntervalRef.current);
    };
  }, [isLive, range]);

  const handleRunComparison = async () => {
    setComparing(true);
    setCompareSummary(null);
    toast('Running virtual traffic comparison benchmark...', 'info');
    try {
      const res = await fetch(`${API_BASE}/api/analytics/compare`, { method: 'POST' });
      if (res.ok) {
        const result = await res.json();
        
        let fixedSum = 0;
        let slidingSum = 0;
        let tokenSum = 0;

        const cumulativeTimeline = result.data.map((item: any) => {
          fixedSum += item.Fixed;
          slidingSum += item.Sliding;
          tokenSum += item.Token;
          return {
            timeOffset: item.timeOffset,
            'Fixed Window': fixedSum,
            'Sliding Window': slidingSum,
            'Token Bucket': tokenSum
          };
        });

        setCompareData(cumulativeTimeline);
        
        setCompareSummary({
          total: result.workloadSize,
          fixedAllowed: fixedSum,
          slidingAllowed: slidingSum,
          tokenAllowed: tokenSum
        });

        toast('Benchmark completed! Visual curves compiled.', 'success');
      } else {
        toast('Comparison run failed', 'danger');
      }
    } catch (err) {
      console.error(err);
      toast('Network error during comparison test', 'danger');
    } finally {
      setComparing(false);
    }
  };

  const downloadExport = async (format: 'csv' | 'pdf') => {
    try {
      toast(`Generating ${format.toUpperCase()} analytics report...`, 'info');
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/analytics/export?format=${format}&range=${range}`, {
        headers,
      });

      if (!res.ok) {
        toast(`Failed to generate ${format.toUpperCase()} report`, 'danger');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ratelimit_report_${Date.now()}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast(`${format.toUpperCase()} report downloaded successfully!`, 'success');
    } catch (err) {
      toast(`Export ${format.toUpperCase()} error`, 'danger');
    }
  };

  const BRUTAL_TOOLTIP = {
    contentStyle: { 
      background: 'var(--bg-secondary)', 
      borderColor: 'var(--border-color)',
      border: '2px solid var(--border-color)',
      fontSize: '11px',
      color: 'var(--text-primary)',
      fontFamily: 'JetBrains Mono, monospace',
      boxShadow: '4px 4px 0px var(--shadow-color)'
    }
  };

  return (
    <div className="space-y-8">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b-3 border-[var(--border-color)]">
        <div>
          <h1 className="text-3xl font-black text-[var(--text-primary)] tracking-[0.08em] uppercase flex items-center gap-3">
            <BarChart3 className="h-7 w-7 text-[var(--accent-lime)]" />
            OPERATIONS ANALYTICS
          </h1>
          <p className="text-[var(--text-muted)] text-xs font-mono uppercase tracking-widest mt-2">
            Analyze route traffic, block rates, and export CSV/PDF reports
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {/* Export CSV / PDF Buttons */}
          <button
            onClick={() => downloadExport('csv')}
            className="bg-[var(--accent-lime)] text-black border-2 border-[var(--border-color)] px-3 py-1.5 font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_var(--shadow-color)] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_var(--shadow-color)] transition-all flex items-center space-x-1.5"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>CSV Export</span>
          </button>

          <button
            onClick={() => downloadExport('pdf')}
            className="bg-[var(--accent-cyan)] text-black border-2 border-[var(--border-color)] px-3 py-1.5 font-mono text-xs font-bold uppercase shadow-[2px_2px_0px_var(--shadow-color)] hover:translate-x-[-1px] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_var(--shadow-color)] transition-all flex items-center space-x-1.5"
          >
            <FileText className="w-4 h-4" />
            <span>PDF Export</span>
          </button>

          {/* Time range switcher */}
          <div className="flex border-2 border-[var(--border-color)] font-mono text-xs">
            {['1m', '5m', '1h'].map(t => (
              <button
                key={t}
                onClick={() => setRange(t)}
                className={`px-3 py-1.5 font-bold uppercase border-r-2 border-[var(--border-color)] last:border-r-0 transition-all ${
                  range === t 
                    ? 'bg-[var(--accent-purple)] text-white' 
                    : 'bg-[var(--bg-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsLive(!isLive)}
            className={`stamp ${isLive ? 'stamp-success' : 'stamp-ghost'} sticker`}
          >
            {isLive ? <><span className="led led-success"></span> LIVE</> : <><Pause className="h-3 w-3" /> PAUSED</>}
          </button>
        </div>
      </div>

      {/* Stacked area chart */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b-2 border-[var(--border-color)] pb-4 mb-4 space-y-0">
          <div className="flex flex-col gap-0.5">
            <CardTitle>WORKLOAD LOAD PROFILE</CardTitle>
            <CardDescription>Allowed queries vs throttled queries</CardDescription>
          </div>
          <button 
            onClick={fetchAnalytics}
            className="btn-brutal p-2 bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-primary)]"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </CardHeader>
        <CardContent className="h-64 chart-grid-bg border-2 border-[var(--border-color)]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeSeries} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid stroke="rgba(128,128,128,0.1)" />
              <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={9} tickLine={false} fontFamily="JetBrains Mono" />
              <YAxis stroke="var(--text-muted)" fontSize={9} tickLine={false} allowDecimals={false} fontFamily="JetBrains Mono" />
              <Tooltip {...BRUTAL_TOOLTIP} />
              <Area 
                type="stepAfter" 
                dataKey="allowed" 
                stroke="var(--accent-lime)" 
                strokeWidth={2}
                fillOpacity={0.25} 
                fill="var(--accent-lime)" 
                name="Allowed (200)"
                stackId="1"
              />
              <Area 
                type="stepAfter" 
                dataKey="blocked" 
                stroke="var(--accent-pink)" 
                strokeWidth={2}
                fillOpacity={0.25} 
                fill="var(--accent-pink)" 
                name="Blocked (429)"
                stackId="1"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Route workload + top offenders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between border-b-2 border-[var(--border-color)] pb-4 mb-4 space-y-0">
            <div className="flex flex-col gap-0.5">
              <CardTitle>ENDPOINT DISTRIBUTION</CardTitle>
              <CardDescription>Request volumes and failure rates by route</CardDescription>
            </div>
            <button 
              onClick={() => downloadExport('csv')}
              className="btn-brutal px-3 py-1.5 text-[10px] bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-primary)] flex items-center gap-1.5 font-mono font-bold"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {endpoints.length > 0 ? (
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b-2 border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                    <th className="p-2">ENDPOINT</th>
                    <th className="p-2 text-right">TOTAL</th>
                    <th className="p-2 text-right">ALLOWED</th>
                    <th className="p-2 text-right">BLOCKED</th>
                    <th className="p-2 text-right">BLOCK RATE</th>
                  </tr>
                </thead>
                <tbody className="divide-y border-[var(--border-color)]">
                  {endpoints.map((e, idx) => (
                    <tr key={idx} className="hover:bg-[var(--bg-primary)]">
                      <td className="p-2 font-bold text-[var(--text-primary)]">{e.name}</td>
                      <td className="p-2 text-right">{e.total}</td>
                      <td className="p-2 text-right text-[var(--accent-lime)] font-bold">{e.allowed}</td>
                      <td className="p-2 text-right text-[var(--accent-pink)] font-bold">{e.blocked}</td>
                      <td className="p-2 text-right">
                        <span className={`stamp text-[9px] ${
                          e.blockRate > 40 ? 'stamp-danger' : 'stamp-success'
                        }`}>
                          {e.blockRate}%
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="text-center py-10 text-[var(--text-muted)] font-mono uppercase text-xs tracking-wider">No workload records found.</div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <CardHeader className="border-b-2 border-[var(--border-color)] pb-4 mb-4">
              <CardTitle>TOP REQUEST SOURCES</CardTitle>
              <CardDescription>Identities with highest block percentages</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 font-mono">
              {clients.length > 0 ? (
                clients.map((c, idx) => (
                  <div key={idx} className="p-3 bg-[var(--bg-primary)] border-2 border-[var(--border-color)] flex items-center justify-between">
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold text-[var(--text-primary)] block">{c.ip}</span>
                      <span className="text-[10px] text-[var(--text-muted)] uppercase">Total: {c.total} queries</span>
                    </div>
                    <div className="text-right space-y-1.5">
                      <span className="stamp stamp-danger text-[9px]">{c.blockRate}% BLOCK</span>
                      <div className="w-24 h-2 bg-[var(--bg-secondary)] border border-[var(--border-color)] overflow-hidden">
                        <div 
                          className="h-full bg-[var(--accent-pink)]"
                          style={{ width: `${c.blockRate}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 text-[var(--text-muted)] uppercase text-xs tracking-wider">No client records found.</div>
              )}
            </CardContent>
          </div>
        </Card>
      </div>

      {/* Comparison benchmark */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between border-b-2 border-[var(--border-color)] pb-4 mb-4 space-y-0">
          <div className="flex flex-col gap-0.5">
            <CardTitle>ALGORITHM COMPARISON BENCHMARK</CardTitle>
            <CardDescription>Fires synthetic workload (35 queries) to graph behaviors side-by-side</CardDescription>
          </div>
          
          <button
            onClick={handleRunComparison}
            disabled={comparing}
            className="btn-brutal-accent px-4 py-2 text-xs font-bold font-mono flex items-center gap-2 disabled:opacity-50"
          >
            <Flame className="h-4 w-4" />
            {comparing ? 'TESTING...' : 'RUN BENCHMARK'}
          </button>
        </CardHeader>
        <CardContent className="space-y-6">
          {compareData.length > 0 ? (
            <>
              {compareSummary && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
                  <div className="p-4 bg-[var(--bg-primary)] border-2 border-[var(--border-color)]">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1">FIXED WINDOW</span>
                    <div className="text-lg font-bold text-[var(--accent-purple)] font-mono">
                      {compareSummary.fixedAllowed} / {compareSummary.total}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">PASS: {((compareSummary.fixedAllowed / compareSummary.total) * 100).toFixed(0)}%</span>
                  </div>

                  <div className="p-4 bg-[var(--bg-primary)] border-2 border-[var(--border-color)]">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1">SLIDING WINDOW</span>
                    <div className="text-lg font-bold text-[var(--accent-amber)] font-mono">
                      {compareSummary.slidingAllowed} / {compareSummary.total}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">PASS: {((compareSummary.slidingAllowed / compareSummary.total) * 100).toFixed(0)}%</span>
                  </div>

                  <div className="p-4 bg-[var(--bg-primary)] border-2 border-[var(--border-color)]">
                    <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider block mb-1">TOKEN BUCKET</span>
                    <div className="text-lg font-bold text-[var(--accent-lime)] font-mono">
                      {compareSummary.tokenAllowed} / {compareSummary.total}
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">PASS: {((compareSummary.tokenAllowed / compareSummary.total) * 100).toFixed(0)}%</span>
                  </div>
                </div>
              )}

              <div className="h-64 chart-grid-bg border-2 border-[var(--border-color)]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={compareData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(128,128,128,0.1)" />
                    <XAxis dataKey="timeOffset" stroke="var(--text-muted)" fontSize={9} tickLine={false} fontFamily="JetBrains Mono" />
                    <YAxis stroke="var(--text-muted)" fontSize={9} tickLine={false} fontFamily="JetBrains Mono" />
                    <Tooltip {...BRUTAL_TOOLTIP} />
                    <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px', fontFamily: 'JetBrains Mono' }} />
                    <Line type="stepAfter" dataKey="Fixed Window" stroke="var(--accent-purple)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    <Line type="stepAfter" dataKey="Sliding Window" stroke="var(--accent-amber)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                    <Line type="stepAfter" dataKey="Token Bucket" stroke="var(--accent-lime)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 border-2 border-dashed border-[var(--border-color)] text-[var(--text-muted)] text-sm font-mono">
              <Flame className="h-8 w-8 mb-2 text-[var(--accent-lime)]" />
              <p className="font-bold uppercase tracking-wider text-xs">BENCHMARKING IDLE</p>
              <p className="text-[10px] mt-1 max-w-[280px] text-center">
                Click "RUN BENCHMARK" above to test against all three algorithms.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Analytics;
