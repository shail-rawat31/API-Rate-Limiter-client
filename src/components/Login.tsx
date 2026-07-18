import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, Key, ArrowRight, Sparkles, UserCheck } from 'lucide-react';

interface LoginProps {
  onSwitchToRegister: () => void;
}

export const Login: React.FC<LoginProps> = ({ onSwitchToRegister }) => {
  const { login, demoLogin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoClick = async (role: 'user' | 'admin') => {
    setError('');
    setLoading(true);
    try {
      await demoLogin(role);
    } catch (err: any) {
      setError(err.message || 'Demo sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] p-4 text-[var(--text-primary)]">
      <div className="w-full max-w-md bg-[var(--bg-secondary)] border-3 border-[var(--border-color)] shadow-[6px_6px_0px_var(--shadow-color)] p-6 md:p-8 space-y-6">
        {/* Header Stamp */}
        <div className="flex items-center space-x-3 border-b-3 border-[var(--border-color)] pb-4">
          <div className="w-10 h-10 bg-[var(--accent-lime)] border-2 border-[var(--border-color)] flex items-center justify-center font-bold text-black shadow-[2px_2px_0px_var(--shadow-color)]">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">RateLimit.io</h1>
            <p className="text-xs font-mono text-[var(--text-muted)]">Phase 2 — Security & Identity</p>
          </div>
        </div>

        {error && (
          <div className="bg-[var(--accent-pink)] text-black border-2 border-[var(--border-color)] p-3 text-xs font-mono font-bold shadow-[2px_2px_0px_var(--shadow-color)]">
            ERROR: {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono font-bold uppercase mb-1">Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@company.com"
              required
              className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:bg-[var(--accent-lime)]/10 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-mono font-bold uppercase mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:bg-[var(--accent-lime)]/10 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[var(--accent-lime)] text-black font-bold uppercase border-2 border-[var(--border-color)] py-3 px-4 shadow-[4px_4px_0px_var(--shadow-color)] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_var(--shadow-color)] active:translate-x-[0px] active:translate-y-[0px] active:shadow-[2px_2px_0px_var(--shadow-color)] transition-all flex items-center justify-center space-x-2"
          >
            <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Live Demo Banner Quick-Login */}
        <div className="border-t-3 border-dashed border-[var(--border-color)] pt-4 space-y-3">
          <div className="flex items-center space-x-1.5 text-xs font-mono font-bold uppercase text-[var(--accent-cyan)]">
            <Sparkles className="w-4 h-4" />
            <span>Instant Demo Access</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => handleDemoClick('user')}
              disabled={loading}
              className="bg-[var(--bg-primary)] border-2 border-[var(--border-color)] py-2 px-2 text-xs font-mono font-bold uppercase hover:bg-[var(--accent-cyan)] hover:text-black shadow-[2px_2px_0px_var(--shadow-color)] active:translate-y-[1px] transition-all flex items-center justify-center space-x-1"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Demo User</span>
            </button>

            <button
              onClick={() => handleDemoClick('admin')}
              disabled={loading}
              className="bg-[var(--bg-primary)] border-2 border-[var(--border-color)] py-2 px-2 text-xs font-mono font-bold uppercase hover:bg-[var(--accent-purple)] hover:text-white shadow-[2px_2px_0px_var(--shadow-color)] active:translate-y-[1px] transition-all flex items-center justify-center space-x-1"
            >
              <Key className="w-3.5 h-3.5" />
              <span>Demo Admin</span>
            </button>
          </div>
        </div>

        <div className="text-center pt-2">
          <p className="text-xs font-mono text-[var(--text-muted)]">
            Need an account?{' '}
            <button
              onClick={onSwitchToRegister}
              className="font-bold underline text-[var(--accent-lime)] hover:text-[var(--text-primary)] transition-colors"
            >
              Create Account
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
