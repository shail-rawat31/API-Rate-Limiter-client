import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Key, Plus, Copy, Check, Trash2, ShieldAlert, Sparkles, Clock } from 'lucide-react';

export interface ApiKeyItem {
  id: string;
  label: string;
  keyPrefix: string;
  tier: 'free' | 'pro' | 'enterprise';
  createdAt: string;
  lastUsedAt?: string;
  revoked: boolean;
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export const ApiKeys: React.FC = () => {
  const { token } = useAuth();
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newTier, setNewTier] = useState<'free' | 'pro' | 'enterprise'>('free');
  const [generatedRawKey, setGeneratedRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchKeys = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/api/keys`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok) {
        setKeys(data.keys || []);
      } else {
        setError(data.message || 'Failed to load API keys');
      }
    } catch (err: any) {
      setError('Network error fetching API keys');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchKeys();
  }, [token]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/api/keys`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ label: newLabel, tier: newTier }),
      });
      const data = await res.json();
      if (res.ok) {
        setGeneratedRawKey(data.rawKey);
        fetchKeys();
      } else {
        setError(data.message || 'Failed to create key');
      }
    } catch (err: any) {
      setError('Network error creating API key');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!window.confirm('Are you sure you want to revoke this API key? This action is immediate and cannot be undone.')) {
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/api/keys/${id}/revoke`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        fetchKeys();
      } else {
        const data = await res.json();
        alert(data.message || 'Failed to revoke key');
      }
    } catch (err) {
      alert('Network error revoking API key');
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setGeneratedRawKey(null);
    setNewLabel('');
    setNewTier('free');
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--bg-secondary)] border-3 border-[var(--border-color)] p-5 shadow-[4px_4px_0px_var(--shadow-color)]">
        <div>
          <h2 className="text-xl font-black uppercase tracking-tight flex items-center space-x-2">
            <Key className="w-5 h-5 text-[var(--accent-lime)]" />
            <span>API Key Management</span>
          </h2>
          <p className="text-xs font-mono text-[var(--text-muted)] mt-1">
            Upstash / Kong-style authentication tokens & tier-based rate limit enforcement
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-[var(--accent-lime)] text-black font-bold uppercase border-2 border-[var(--border-color)] px-4 py-2 text.xs font-mono shadow-[3px_3px_0px_var(--shadow-color)] hover:translate-x-[-2px] hover:translate-y-[-2px] hover:shadow-[5px_5px_0px_var(--shadow-color)] active:translate-x-[0px] active:translate-y-[0px] active:shadow-[1px_1px_0px_var(--shadow-color)] transition-all flex items-center justify-center space-x-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Generate New Key</span>
        </button>
      </div>

      {error && (
        <div className="bg-[var(--accent-pink)] text-black border-2 border-[var(--border-color)] p-3 text-xs font-mono font-bold shadow-[2px_2px_0px_var(--shadow-color)]">
          ERROR: {error}
        </div>
      )}

      {/* Keys Table Container */}
      <div className="bg-[var(--bg-secondary)] border-3 border-[var(--border-color)] shadow-[4px_4px_0px_var(--shadow-color)] overflow-hidden">
        {loading ? (
          <div className="p-8 text-center font-mono text-sm uppercase text-[var(--text-muted)] animate-pulse">
            Loading API Credentials...
          </div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center font-mono space-y-3">
            <ShieldAlert className="w-10 h-10 text-[var(--accent-pink)] mx-auto" />
            <p className="text-sm font-bold uppercase">No active API keys found</p>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Generate an API key to test tier-specific limits (Free 100/min, Pro 1k/min, Enterprise 10k/min) in the API Simulator.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse font-mono text-xs">
              <thead>
                <tr className="bg-[var(--bg-primary)] border-b-3 border-[var(--border-color)] text-left font-bold uppercase text-[var(--text-primary)]">
                  <th className="p-3 border-r-2 border-[var(--border-color)]">Label</th>
                  <th className="p-3 border-r-2 border-[var(--border-color)]">Key Prefix</th>
                  <th className="p-3 border-r-2 border-[var(--border-color)]">Rate Limit Tier</th>
                  <th className="p-3 border-r-2 border-[var(--border-color)]">Created</th>
                  <th className="p-3 border-r-2 border-[var(--border-color)]">Last Used</th>
                  <th className="p-3 border-r-2 border-[var(--border-color)]">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-[var(--border-color)]">
                {keys.map((k) => (
                  <tr key={k.id} className="hover:bg-[var(--bg-primary)]/50 transition-colors">
                    <td className="p-3 font-bold text-[var(--text-primary)] border-r-2 border-[var(--border-color)]">
                      {k.label}
                    </td>
                    <td className="p-3 font-mono text-xs tracking-wider border-r-2 border-[var(--border-color)]">
                      <code className="bg-[var(--bg-primary)] px-2 py-1 border border-[var(--border-color)] font-bold">
                        {k.keyPrefix}
                      </code>
                    </td>
                    <td className="p-3 border-r-2 border-[var(--border-color)]">
                      {k.tier === 'free' && (
                        <span className="bg-slate-300 text-slate-900 border border-slate-900 px-2 py-0.5 font-bold uppercase text-[10px]">
                          Free (100/m)
                        </span>
                      )}
                      {k.tier === 'pro' && (
                        <span className="bg-[var(--accent-purple)] text-white border border-black px-2 py-0.5 font-bold uppercase text-[10px] shadow-[1px_1px_0px_#000]">
                          Pro (1,000/m)
                        </span>
                      )}
                      {k.tier === 'enterprise' && (
                        <span className="bg-[var(--accent-lime)] text-black border border-black px-2 py-0.5 font-bold uppercase text-[10px] shadow-[1px_1px_0px_#000]">
                          Enterprise (10k/m)
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-[var(--text-muted)] border-r-2 border-[var(--border-color)]">
                      {new Date(k.createdAt).toLocaleDateString()}
                    </td>
                    <td className="p-3 text-[var(--text-muted)] border-r-2 border-[var(--border-color)]">
                      {k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleTimeString() : 'Never'}
                    </td>
                    <td className="p-3 border-r-2 border-[var(--border-color)]">
                      {k.revoked ? (
                        <span className="bg-[var(--accent-pink)] text-black border border-black px-2 py-0.5 font-bold uppercase text-[10px]">
                          Revoked
                        </span>
                      ) : (
                        <span className="bg-[var(--accent-cyan)] text-black border border-black px-2 py-0.5 font-bold uppercase text-[10px]">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      {!k.revoked && (
                        <button
                          onClick={() => handleRevokeKey(k.id)}
                          className="text-[var(--accent-pink)] hover:text-red-700 font-bold uppercase text-[11px] underline flex items-center space-x-1 ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Revoke</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Generate Key Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-[var(--bg-secondary)] border-3 border-[var(--border-color)] shadow-[8px_8px_0px_var(--shadow-color)] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between border-b-2 border-[var(--border-color)] pb-3">
              <h3 className="font-black text-lg uppercase tracking-tight flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-[var(--accent-lime)]" />
                <span>Generate New API Key</span>
              </h3>
              <button
                onClick={closeModal}
                className="font-mono font-bold text-lg hover:text-[var(--accent-pink)]"
              >
                ✕
              </button>
            </div>

            {!generatedRawKey ? (
              <form onSubmit={handleCreateKey} className="space-y-4 font-mono text-xs">
                <div>
                  <label className="block font-bold uppercase mb-1">Key Identifier / Label</label>
                  <input
                    type="text"
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g. Mobile Production Client"
                    required
                    className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-bold uppercase mb-1">Rate Limit Preset Tier</label>
                  <select
                    value={newTier}
                    onChange={(e: any) => setNewTier(e.target.value)}
                    className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 text-sm font-mono text-[var(--text-primary)] focus:outline-none"
                  >
                    <option value="free">Free Tier (100 req/min)</option>
                    <option value="pro">Pro Tier (1,000 req/min)</option>
                    <option value="enterprise">Enterprise Tier (10,000 req/min)</option>
                  </select>
                </div>

                <div className="pt-2 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 border-2 border-[var(--border-color)] font-bold uppercase bg-[var(--bg-primary)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 border-2 border-[var(--border-color)] font-bold uppercase bg-[var(--accent-lime)] text-black shadow-[2px_2px_0px_var(--shadow-color)]"
                  >
                    {submitting ? 'Generating...' : 'Issue API Key'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 font-mono text-xs">
                <div className="bg-[var(--accent-lime)]/20 border-2 border-[var(--accent-lime)] p-3 space-y-2">
                  <div className="font-bold uppercase text-[var(--accent-lime)] flex items-center space-x-1.5">
                    <Check className="w-4 h-4" />
                    <span>API Key Generated Successfully</span>
                  </div>
                  <p className="text-[11px] text-[var(--text-primary)]">
                    Please copy your key immediately. For security reasons, it will **never be shown again**.
                  </p>
                </div>

                <div>
                  <label className="block font-bold uppercase mb-1 text-[var(--text-muted)]">Raw Secret Key</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      readOnly
                      value={generatedRawKey}
                      className="w-full bg-[var(--bg-primary)] border-2 border-[var(--border-color)] px-3 py-2 font-mono text-xs font-bold text-[var(--accent-lime)] focus:outline-none"
                    />
                    <button
                      onClick={() => copyToClipboard(generatedRawKey)}
                      className="bg-[var(--accent-lime)] text-black border-2 border-[var(--border-color)] p-2 font-bold shadow-[2px_2px_0px_var(--shadow-color)]"
                      title="Copy Key"
                    >
                      {copied ? <Check className="w-4 h-4 text-black" /> : <Copy className="w-4 h-4 text-black" />}
                    </button>
                  </div>
                </div>

                <div className="pt-2 text-right">
                  <button
                    onClick={closeModal}
                    className="px-5 py-2 border-2 border-[var(--border-color)] font-bold uppercase bg-[var(--accent-cyan)] text-black shadow-[2px_2px_0px_var(--shadow-color)]"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
