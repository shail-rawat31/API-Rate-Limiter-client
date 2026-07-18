import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Login } from './Login';
import { Register } from './Register';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { token, loading } = useAuth();
  const [authMode, setAuthMode] = React.useState<'login' | 'register'>('login');

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center font-mono">
        <div className="bg-[var(--bg-secondary)] border-3 border-[var(--border-color)] p-6 shadow-[6px_6px_0px_var(--shadow-color)] flex items-center space-x-3">
          <div className="w-4 h-4 bg-[var(--accent-lime)] animate-ping" />
          <span className="font-bold uppercase tracking-widest text-sm text-[var(--text-primary)]">
            Authenticating Session...
          </span>
        </div>
      </div>
    );
  }

  if (!token) {
    if (authMode === 'register') {
      return <Register onSwitchToLogin={() => setAuthMode('login')} />;
    }
    return <Login onSwitchToRegister={() => setAuthMode('register')} />;
  }

  return <>{children}</>;
};
