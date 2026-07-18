import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Activity, 
  BarChart3, 
  Database, 
  Sliders, 
  Cpu, 
  Key,
  LogOut,
  User,
  Menu,
  X
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { ToastProvider, useToast } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ThemeToggle } from './components/ThemeToggle';
import Dashboard from './components/Dashboard';
import ApiSimulator from './components/ApiSimulator';
import Analytics from './components/Analytics';
import RequestLogs from './components/RequestLogs';
import Settings from './components/Settings';
import { ApiKeys } from './components/ApiKeys';

interface SystemSummary {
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

const NAV_ITEMS = [
  { id: 'dashboard', label: 'DASHBOARD', icon: LayoutDashboard },
  { id: 'simulator', label: 'API SIMULATOR', icon: Activity },
  { id: 'analytics', label: 'ANALYTICS', icon: BarChart3 },
  { id: 'logs', label: 'REQUEST LOGS', icon: Database },
  { id: 'keys', label: 'API KEYS', icon: Key },
  { id: 'settings', label: 'ALGORITHM CONFIG', icon: Sliders },
] as const;

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

function MainApp() {
  const { user, logout, token } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [socketConnected, setSocketConnected] = useState<boolean>(false);
  const [lastRequestEvent, setLastRequestEvent] = useState<any>(null);
  const [systemStats, setSystemStats] = useState<SystemSummary | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  
  const { toast } = useToast();

  const fetchSystemSummary = async () => {
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(`${API_BASE}/api/analytics/summary`, { headers });
      if (res.ok) {
        const data = await res.json();
        setSystemStats(data);
      }
    } catch (err) {
      console.error('Failed to fetch summary stats:', err);
    }
  };

  useEffect(() => {
    fetchSystemSummary();

    const socketClient = io(API_BASE, {
      transports: ['websocket', 'polling']
    });

    socketClient.on('connect', () => {
      setSocketConnected(true);
      toast('WebSocket Connection Established', 'success');
    });

    socketClient.on('disconnect', () => {
      setSocketConnected(false);
      toast('WebSocket Disconnected', 'danger');
    });

    socketClient.on('request', (event: any) => {
      setLastRequestEvent(event);
      setSystemStats(prev => {
        if (!prev) return null;
        const total = prev.total + 1;
        const allowed = prev.allowed + (event.status === 'allowed' ? 1 : 0);
        const blocked = prev.blocked + (event.status === 'blocked' ? 1 : 0);
        return {
          ...prev,
          total,
          allowed,
          blocked,
          blockedRate: total > 0 ? parseFloat(((blocked / total) * 100).toFixed(1)) : 0
        };
      });

      if (event.status === 'blocked') {
        toast(`429 Blocked: ${event.userIp} hit limit on ${event.endpoint}`, 'warning');
      }
    });

    return () => {
      socketClient.disconnect();
    };
  }, [token, toast]);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard 
            setActiveTab={setActiveTab} 
            systemStats={systemStats} 
            fetchStats={fetchSystemSummary}
            lastRequestEvent={lastRequestEvent}
          />
        );
      case 'simulator':
        return (
          <ApiSimulator 
            systemStats={systemStats}
            lastRequestEvent={lastRequestEvent}
          />
        );
      case 'analytics':
        return <Analytics lastRequestEvent={lastRequestEvent} />;
      case 'logs':
        return (
          <RequestLogs 
            lastRequestEvent={lastRequestEvent}
            fetchStats={fetchSystemSummary}
          />
        );
      case 'keys':
        return <ApiKeys />;
      case 'settings':
        return (
          <Settings 
            fetchStats={fetchSystemSummary} 
          />
        );
      default:
        return (
          <Dashboard 
            setActiveTab={setActiveTab} 
            systemStats={systemStats} 
            fetchStats={fetchSystemSummary}
            lastRequestEvent={lastRequestEvent}
          />
        );
    }
  };

  return (
    <div className="flex min-h-screen text-[var(--text-primary)] font-sans antialiased bg-[var(--bg-primary)]">
      {/* Mobile Top Bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 bg-[var(--bg-secondary)] border-b-3 border-[var(--border-color)] px-4 py-3 flex items-center justify-between z-50 shadow-[0px_4px_0px_var(--shadow-color)]">
        <div className="flex items-center space-x-2">
          <div className="h-7 w-7 bg-[var(--accent-lime)] border-2 border-black flex items-center justify-center">
            <Cpu className="h-4 w-4 text-black" />
          </div>
          <span className="font-black text-sm uppercase tracking-wider">RateLimit.io</span>
        </div>

        <div className="flex items-center space-x-2">
          <ThemeToggle />
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 border-2 border-[var(--border-color)] bg-[var(--bg-primary)]"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`
        fixed h-screen w-64 bg-[var(--bg-secondary)] border-r-3 border-[var(--border-color)] p-6 flex flex-col justify-between z-40 transition-transform duration-200
        ${mobileMenuOpen ? 'translate-x-0 top-14' : '-translate-x-full lg:translate-x-0 top-0'}
      `}>
        <div>
          {/* Logo & Theme Header */}
          <div className="hidden lg:flex items-center justify-between gap-2 mb-8 pb-4 border-b-2 border-[var(--border-color)] font-mono">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 bg-[var(--accent-lime)] border-2 border-[var(--border-color)] flex items-center justify-center font-bold text-black shadow-[2px_2px_0px_var(--shadow-color)]">
                <Cpu className="h-4 w-4" />
              </div>
              <span className="font-black text-base tracking-widest uppercase">
                RateLimit
              </span>
            </div>
            <ThemeToggle />
          </div>

          {/* User Account Info */}
          {user && (
            <div className="mb-6 p-3 bg-[var(--bg-primary)] border-2 border-[var(--border-color)] shadow-[2px_2px_0px_var(--shadow-color)] font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold truncate max-w-[120px] text-[var(--accent-lime)]" title={user.email}>
                  {user.email}
                </span>
                <span className="bg-[var(--accent-purple)] text-white text-[9px] font-bold px-1.5 py-0.5 uppercase">
                  {user.role}
                </span>
              </div>
            </div>
          )}

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1.5">
            {NAV_ITEMS.map(item => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-3 px-4 py-3 font-mono font-bold text-xs tracking-wider text-left border-2 transition-all ${
                    isActive
                      ? 'bg-[var(--accent-lime)] border-[var(--border-color)] text-black shadow-[3px_3px_0px_var(--shadow-color)]'
                      : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-primary)] hover:border-[var(--border-color)]'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'text-black' : 'text-[var(--accent-cyan)]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer & Logout */}
        <div className="flex flex-col gap-3 pt-4 border-t-2 border-[var(--border-color)] font-mono">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)] uppercase tracking-wider text-[10px]">WebSocket</span>
            {socketConnected ? (
              <span className="stamp stamp-success sticker">
                <span className="led led-success"></span>
                ACTIVE
              </span>
            ) : (
              <span className="stamp stamp-danger sticker-right">
                <span className="led led-danger"></span>
                OFFLINE
              </span>
            )}
          </div>

          <button
            onClick={logout}
            className="w-full bg-[var(--accent-pink)] text-white font-bold uppercase border-2 border-[var(--border-color)] py-2 px-3 text-xs shadow-[2px_2px_0px_var(--shadow-color)] hover:translate-y-[-1px] hover:shadow-[3px_3px_0px_var(--shadow-color)] active:translate-y-[0px] transition-all flex items-center justify-center space-x-2 mt-2"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content View */}
      <main className="flex-grow lg:pl-64 min-h-screen pt-16 lg:pt-0">
        <div className="p-4 sm:p-6 lg:p-10 max-w-7xl mx-auto w-full">
          {renderContent()}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ProtectedRoute>
          <MainApp />
        </ProtectedRoute>
      </ToastProvider>
    </AuthProvider>
  );
}
