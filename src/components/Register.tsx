import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Shield, UserPlus, ArrowRight } from 'lucide-react';

interface RegisterProps {
  onSwitchToLogin: () => void;
}

export const Register: React.FC<RegisterProps> = ({ onSwitchToLogin }) => {
  const { register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'user' | 'admin'>('user');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await register(email, password, role);
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] p-4 text-[var(--text-primary)]">
      <div className="w-full max-w-md bg-[var(--bg-secondary)] border-3 border-[var(--border-color)] shadow-[6px_6px_0px_var(--shadow-color)] p-6 md:p-8 space-y-6">
        <div className="flex items-center space-x-3 border-b-3 border-[var(--border-color)] pb-4">
          <div className="w-10 h-10 bg-[var(--accent-cyan)] border-2 border-[var(--border-color)] flex items-center justify-center font-bold text-black shadow-[2px_2px_0px_var(--shadow-color)]">
            <UserPlus className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">Create Account</h1>
            <p className="text-xs font-mono text-[var(--text-muted)]">RateLimit.io Developer Portal</p>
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
              placeholder="new.developer@company.com"
              required
              className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:bg-[var(--accent-cyan)]/10 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-mono font-bold uppercase mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              required
              minLength={6}
              className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:bg-[var(--accent-cyan)]/10 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-mono font-bold uppercase mb-1">Initial Role</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('user')}
                className={`py-2 px-3 border-2 border-[var(--border-color)] text-xs font-mono font-bold uppercase shadow-[2px_2px_0px_var(--shadow-color)] transition-all ${
                  role === 'user' ? 'bg-[var(--accent-lime)] text-black' : 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
                }`}
              >
                Developer (User)
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`py-2 px-3 border-2 border-[var(--border-color)] text-xs font-mono font-bold uppercase shadow-[2px_2px_0px_var(--shadow-color)] transition-all ${
                  role === 'admin' ? 'bg-[var(--accent-purple)] text-white' : 'bg-[var(--bg-primary)] text-[var(--text-primary)]'
                }`}
              >
                System Admin
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[var(--accent-cyan)] text-black font-bold uppercase border-2 border-[var(--border-color)] py-3 px-4 shadow-[4px_4px_0px_var(--shadow-color)] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[6px_6px_0px_var(--shadow-color)] active:translate-x-[0px] active:translate-y-[0px] active:shadow-[2px_2px_0px_var(--shadow-color)] transition-all flex items-center justify-center space-x-2"
          >
            <span>{loading ? 'Creating Sandbox...' : 'Register Sandbox'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="text-center pt-2">
          <p className="text-xs font-mono text-[var(--text-muted)]">
            Already have an account?{' '}
            <button
              onClick={onSwitchToLogin}
              className="font-bold underline text-[var(--accent-cyan)] hover:text-[var(--text-primary)] transition-colors"
            >
              Sign In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};
