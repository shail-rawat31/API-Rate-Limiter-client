import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Trash2, 
  Download, 
  Filter, 
  Database,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Clock,
  Terminal,
  Activity,
  User,
  Settings,
  Shield,
  Layers,
  ArrowUpDown
} from 'lucide-react';
import { Card } from './ui/Card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/Dialog';
import { useToast } from '../context/ToastContext';

interface RequestLogsProps {
  lastRequestEvent: any;
  fetchStats: () => Promise<void>;
}

export const RequestLogs: React.FC<RequestLogsProps> = ({ 
  lastRequestEvent,
  fetchStats
}) => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  
  const [status, setStatus] = useState<string>('all');
  const [endpoint, setEndpoint] = useState<string>('all');
  const [algo, setAlgo] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  
  const [isLiveTail, setIsLiveTail] = useState<boolean>(true);
  
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(false);

  const { toast } = useToast();

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const loadLogs = async () => {
    setLoading(true);
    let url = `/api/logs?page=${page}&limit=12&status=${status}&endpoint=${endpoint}&algorithm=${algo}&search=${debouncedSearch}`;
    if (startDate) url += `&startDate=${startDate}`;
    if (endDate) url += `&endDate=${endDate}`;

    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
        setTotal(data.total);
        setTotalPages(data.pages);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, [page, status, endpoint, algo, debouncedSearch, startDate, endDate]);

  useEffect(() => {
    if (lastRequestEvent && isLiveTail) {
      const matchesStatus = status === 'all' || lastRequestEvent.status === status;
      const matchesEndpoint = endpoint === 'all' || lastRequestEvent.endpoint === endpoint;
      const matchesAlgo = algo === 'all' || lastRequestEvent.algorithm === algo;
      const matchesSearch = !debouncedSearch || lastRequestEvent.userIp.includes(debouncedSearch);

      if (matchesStatus && matchesEndpoint && matchesAlgo && matchesSearch) {
        setLogs(prev => [lastRequestEvent, ...prev.slice(0, 11)]);
        setTotal(prev => prev + 1);
      }
    }
  }, [lastRequestEvent, isLiveTail, status, endpoint, algo, debouncedSearch]);

  const handleClearLogs = async () => {
    if (window.confirm('Clear all audit logs from the database? This resets all metrics.')) {
      try {
        const res = await fetch('/api/logs/clear', { method: 'POST' });
        if (res.ok) {
          setLogs([]);
          setTotal(0);
          setTotalPages(1);
          setPage(1);
          await fetchStats();
          toast('Audits log database cleared successfully', 'success');
        }
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleRowClick = (log: any) => {
    setSelectedLog(log);
    setIsDetailOpen(true);
  };

  const exportCSV = () => {
    if (logs.length === 0) return;
    const headers = ['Timestamp', 'Endpoint', 'Client IP', 'Algorithm', 'Status', 'Remaining Quota', 'Response Time (ms)'];
    const rows = logs.map(l => [
      new Date(l.requestTime).toLocaleString(),
      l.endpoint,
      l.userIp,
      l.algorithm,
      l.status,
      l.remaining,
      l.responseTimeMs
    ]);
    const csvContent = [headers.join(','), ...rows.map(r => r.map(v => `"${v}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `request_audit_logs_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast('CSV log database downloaded', 'success');
  };

  const skip = (page - 1) * 12;

  return (
    <div className="space-y-8">
      
      {/* Header */}
      <div className="flex justify-between items-center flex-wrap gap-4 pb-6 border-b-3 border-[#2A2A2A]">
        <div>
          <h1 className="text-4xl font-bold text-white tracking-[0.08em] uppercase flex items-center gap-3">
            <Database className="h-7 w-7 text-[#6C5CE7]" />
            AUDIT LOGS
          </h1>
          <p className="text-[#888] text-xs font-mono uppercase tracking-widest mt-2">
            Browse and query request log properties persisted in the database
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsLiveTail(!isLiveTail)}
            className={`stamp ${isLiveTail ? 'stamp-success' : 'stamp-ghost'} sticker`}
          >
            {isLiveTail ? <><span className="led led-success"></span> LIVE TAIL</> : 'PAUSED'}
          </button>

          <button 
            onClick={exportCSV}
            disabled={logs.length === 0}
            className="btn-brutal px-3 py-1.5 text-[10px] bg-[#0A0A0A] border-[#2A2A2A] text-[#888] hover:text-white hover:border-[#6C5CE7] flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            EXPORT CSV
          </button>

          <button 
            onClick={handleClearLogs}
            disabled={logs.length === 0}
            className="btn-brutal px-3 py-1.5 text-[10px] bg-[#0A0A0A] border-[#FF4433] text-[#FF4433] hover:bg-[#FF4433] hover:text-white flex items-center gap-1.5 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            PURGE
          </button>
        </div>
      </div>

      {/* Logs Table Card */}
      <Card className="p-0 overflow-hidden">
        {/* Filter bar */}
        <div className="p-6 border-b-2 border-[#2A2A2A] bg-[#0E0E0E] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
            
            <div className="relative">
              <input
                type="text"
                placeholder="IP / KEY ADDRESS..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-brutal w-full pl-9"
              />
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#555]" />
            </div>

            <select
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              className="input-brutal"
            >
              <option value="all">ALL ROUTES</option>
              <option value="/api/products">/api/products</option>
              <option value="/api/login">/api/login</option>
              <option value="/api/search">/api/search</option>
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="input-brutal"
            >
              <option value="all">ALL DECISIONS</option>
              <option value="allowed">ALLOWED (200)</option>
              <option value="blocked">BLOCKED (429)</option>
            </select>

            <select
              value={algo}
              onChange={(e) => setAlgo(e.target.value)}
              className="input-brutal"
            >
              <option value="all">ALL ALGORITHMS</option>
              <option value="fixed_window">FIXED WINDOW</option>
              <option value="sliding_window">SLIDING WINDOW</option>
              <option value="token_bucket">TOKEN BUCKET</option>
            </select>

            <input 
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="input-brutal"
            />

            <input 
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="input-brutal"
            />
          </div>
          
          <div className="flex justify-between items-center text-[10px] text-[#555] font-bold font-mono uppercase tracking-wider">
            <span>SHOWING {logs.length > 0 ? skip + 1 : 0} - {skip + logs.length} OF {total} RECORDS</span>
            <button 
              onClick={loadLogs}
              className="flex items-center gap-1.5 text-[#888] hover:text-white transition-all duration-100"
            >
              <RefreshCw className="h-3 w-3" />
              REFRESH
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          {logs.length > 0 ? (
            <table className="w-full text-left table-brutal">
              <thead>
                <tr className="bg-[#0E0E0E]">
                  <th>TIMESTAMP</th>
                  <th>TARGET ROUTE</th>
                  <th>CLIENT ID</th>
                  <th>LIMITER</th>
                  <th>LATENCY</th>
                  <th>REMAINING</th>
                  <th>DECISION</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr 
                    key={log._id} 
                    onClick={() => handleRowClick(log)}
                    className="cursor-pointer"
                  >
                    <td className="text-[#888]">
                      {new Date(log.requestTime).toLocaleTimeString()}
                    </td>
                    <td className="text-[#ccc] font-bold">
                      {log.endpoint}
                    </td>
                    <td>
                      {log.userIp}
                    </td>
                    <td className="text-[#888]">
                      {log.algorithm.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                    </td>
                    <td className="text-[#888]">
                      {log.responseTimeMs}ms
                    </td>
                    <td className="text-[#888]">
                      {log.remaining}
                    </td>
                    <td>
                      <span className={`stamp text-[9px] ${
                        log.status === 'allowed' ? 'stamp-success' : 'stamp-danger'
                      }`}>
                        {log.status === 'allowed' ? '200 ALLOW' : '429 DENY'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-[#555]">
              <Database className="h-8 w-8 mb-3 text-[#6C5CE7]" />
              <p className="font-bold font-mono uppercase tracking-wider text-xs">LOG STORE EMPTY</p>
              <p className="text-[10px] text-[#555] mt-1 max-w-[280px] text-center font-mono">
                Adjust filters or trigger queries in the simulator.
              </p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t-2 border-[#2A2A2A] bg-[#0E0E0E] flex items-center justify-between text-xs">
            <button
              onClick={() => setPage(prev => Math.max(1, prev - 1))}
              disabled={page === 1}
              className="btn-brutal px-3 py-1.5 text-[10px] bg-[#0A0A0A] border-[#2A2A2A] text-[#888] flex items-center gap-1 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              PREV
            </button>
            <span className="text-[#888] font-mono font-bold uppercase tracking-wider text-[10px]">
              PAGE <strong className="text-white">{page}</strong> OF {totalPages}
            </span>
            <button
              onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
              disabled={page === totalPages}
              className="btn-brutal px-3 py-1.5 text-[10px] bg-[#0A0A0A] border-[#2A2A2A] text-[#888] flex items-center gap-1 disabled:opacity-40"
            >
              NEXT
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </Card>

      {/* Details drawer dialog */}
      {selectedLog && (
        <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                <Clock className="h-5 w-5 text-[#6C5CE7]" />
                QUERY TRANSACTION PROPERTIES
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 p-3 bg-[#0A0A0A] border-2 border-[#2A2A2A]">
                  <span className="text-[10px] font-bold text-[#888] uppercase tracking-[0.15em] font-mono block">TIMESTAMP</span>
                  <span className="font-mono text-[#ccc]">{new Date(selectedLog.requestTime).toLocaleString()}</span>
                </div>
                
                <div className="space-y-1.5 p-3 bg-[#0A0A0A] border-2 border-[#2A2A2A]">
                  <span className="text-[10px] font-bold text-[#888] uppercase tracking-[0.15em] font-mono block">STATUS</span>
                  <span className={`stamp text-[9px] ${selectedLog.status === 'allowed' ? 'stamp-success' : 'stamp-danger'}`}>
                    {selectedLog.status === 'allowed' ? '200 OK (ALLOWED)' : '429 (BLOCKED)'}
                  </span>
                </div>
              </div>

              <div className="space-y-0 p-4 bg-[#0A0A0A] border-2 border-[#2A2A2A]">
                {[
                  { icon: Activity, label: 'ENDPOINT', value: selectedLog.endpoint },
                  { icon: User, label: 'CLIENT ID', value: selectedLog.userIp },
                  { icon: Layers, label: 'ALGORITHM', value: selectedLog.algorithm.split('_').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') },
                  { icon: Settings, label: 'LATENCY', value: `${selectedLog.responseTimeMs}ms` },
                  { icon: Shield, label: 'QUOTA', value: `${selectedLog.remaining} / ${selectedLog.limit} remaining` },
                ].map((item, idx) => (
                  <div key={idx} className={`flex justify-between py-2.5 ${idx < 4 ? 'border-b border-[#1A1A1A]' : ''}`}>
                    <span className="text-[#888] flex items-center gap-1.5 font-mono uppercase tracking-wider text-[10px]">
                      <item.icon className="h-3.5 w-3.5 text-[#6C5CE7]" />
                      {item.label}
                    </span>
                    <span className="font-mono text-[#ccc] text-[11px]">{item.value}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-[#888] uppercase tracking-[0.15em] font-mono block">RAW LOG PAYLOAD</span>
                <pre className="p-3 bg-[#0A0A0A] border-2 border-[#2A2A2A] font-mono text-[10px] text-[#888] overflow-x-auto max-h-40">
                  {JSON.stringify(selectedLog, null, 2)}
                </pre>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};
export default RequestLogs;
