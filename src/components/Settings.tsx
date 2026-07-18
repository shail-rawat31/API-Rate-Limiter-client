import React, { useState, useEffect } from 'react';
import { Sliders, HelpCircle, Check, AlertCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from './ui/Card';
import { useToast } from '../context/ToastContext';

interface SettingsProps {
  fetchStats: () => Promise<void>;
}

function Settings({ fetchStats }: SettingsProps) {
  const [activeAlgo, setActiveAlgo] = useState<'fixed_window' | 'sliding_window' | 'token_bucket'>('fixed_window');
  
  const [fixedLimit, setFixedLimit] = useState<number>(10);
  const [fixedWindowMs, setFixedWindowMs] = useState<number>(15000);
  
  const [slidingLimit, setSlidingLimit] = useState<number>(5);
  const [slidingWindowMs, setSlidingWindowMs] = useState<number>(10000);
  
  const [tokenCapacity, setTokenCapacity] = useState<number>(5);
  const [tokenRefillRate, setTokenRefillRate] = useState<number>(0.2);
  
  const [updating, setUpdating] = useState<boolean>(false);
  const { toast } = useToast();

  useEffect(() => {
    async function loadConfig() {
      try {
        const res = await fetch('/api/config');
        if (res.ok) {
          const config = await res.json();
          setActiveAlgo(config.activeAlgorithm);
          setFixedLimit(config.fixed_limit);
          setFixedWindowMs(config.fixed_windowMs);
          setSlidingLimit(config.sliding_limit);
          setSlidingWindowMs(config.sliding_windowMs);
          setTokenCapacity(config.token_capacity);
          setTokenRefillRate(config.token_refillRate);
        }
      } catch (err) {
        console.error('Error loading configuration:', err);
      }
    }
    loadConfig();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdating(true);

    try {
      const res = await fetch('/api/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          activeAlgorithm: activeAlgo,
          fixed_limit: Number(fixedLimit),
          fixed_windowMs: Number(fixedWindowMs),
          sliding_limit: Number(slidingLimit),
          sliding_windowMs: Number(slidingWindowMs),
          token_capacity: Number(tokenCapacity),
          token_refillRate: Number(tokenRefillRate)
        })
      });

      if (res.ok) {
        toast('Rate limiter configuration updated and caches flushed!', 'success');
        await fetchStats();
      } else {
        toast('Failed to update config options.', 'danger');
      }
    } catch (err) {
      console.error(err);
      toast('Network error saving configuration', 'danger');
    } finally {
      setUpdating(false);
    }
  };

  const getExplanation = () => {
    switch (activeAlgo) {
      case 'fixed_window':
        return {
          title: 'FIXED WINDOW THROTTLING',
          desc: 'Divides timeline blocks into discrete chunks of time. Each block is associated with an independent request counter. When the window completes, the counter resets back to zero.',
          bullets: [
            'Very low memory usage: requires saving only one key-counter hash per user.',
            'Vulnerable to "bursting" near window edges (allowing double limit over boundaries).',
            'Best suited for basic API security layers and standard endpoint restrictions.'
          ]
        };
      case 'sliding_window':
        return {
          title: 'SLIDING WINDOW LOG',
          desc: 'Tracks a rolling sequence of timestamp offsets for each individual user request. Requests age continuously, sliding off the active log timeline to free up quota.',
          bullets: [
            '100% robust protection: guarantees client quota is never exceeded in any rolling window.',
            'Higher memory footprint: requires storing timestamp logs for all client requests.',
            'Perfect for high-security endpoints, transaction operations, and strict user gates.'
          ]
        };
      case 'token_bucket':
        return {
          title: 'TOKEN BUCKET RATE LIMITING',
          desc: 'Tokens accumulate continuously inside a virtual bucket of fixed capacity. Every incoming request consumes exactly one token. If the bucket runs dry, requests block.',
          bullets: [
            'Permits short bursts of high traffic (up to the maximum capacity of the bucket).',
            'Enforces a steady average load matching the token replenishment rate.',
            'Extremely common strategy for cloud routing, SaaS endpoints, and bandwidth control.'
          ]
        };
    }
  };

  const exp = getExplanation();

  return (
    <div className="space-y-8">
      <div className="pb-6 border-b-3 border-[#2A2A2A]">
        <h1 className="text-4xl font-bold text-white tracking-[0.08em] uppercase flex items-center gap-3">
          <Sliders className="h-7 w-7 text-[#6C5CE7]" />
          ALGORITHM CONFIGURATION
        </h1>
        <p className="text-[#888] text-xs font-mono uppercase tracking-widest mt-2">
          Select the active rate limiting algorithm and adjust settings in real-time
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Parameters Editor */}
        <form onSubmit={handleSave} className="lg:col-span-7 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>LIMITING PARAMETERS</CardTitle>
              <CardDescription>Configure active throttling thresholds and timeouts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              
              {/* Algorithm Switcher */}
              <div className="space-y-2">
                <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[#888] font-mono block">
                  SELECT ACTIVE ALGORITHM
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['fixed_window', 'sliding_window', 'token_bucket'] as const).map(type => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setActiveAlgo(type)}
                      className={`px-4 py-3.5 font-bold text-xs border-2 text-center transition-all duration-100 uppercase tracking-wider ${
                        activeAlgo === type
                          ? 'bg-[#6C5CE7] border-[#6C5CE7] text-white shadow-[2px_2px_0px_#000]'
                          : 'bg-[#0A0A0A] border-[#2A2A2A] text-[#888] hover:text-white hover:border-[#6C5CE7]'
                      }`}
                    >
                      {type.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t-2 border-[#2A2A2A] space-y-6">
                {activeAlgo === 'fixed_window' && (
                  <>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-bold font-mono">
                        <label className="text-[#ccc] uppercase tracking-wider text-xs">REQUESTS LIMIT</label>
                        <span className="text-[#6C5CE7]">{fixedLimit} REQS</span>
                      </div>
                      <input 
                        type="range" min="1" max="50" step="1" 
                        value={fixedLimit}
                        onChange={(e) => setFixedLimit(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-bold font-mono">
                        <label className="text-[#ccc] uppercase tracking-wider text-xs">WINDOW SIZE</label>
                        <span className="text-[#6C5CE7]">{fixedWindowMs / 1000}S</span>
                      </div>
                      <input 
                        type="range" min="5" max="60" step="5" 
                        value={fixedWindowMs / 1000}
                        onChange={(e) => setFixedWindowMs(Number(e.target.value) * 1000)}
                        className="w-full"
                      />
                    </div>
                  </>
                )}

                {activeAlgo === 'sliding_window' && (
                  <>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-bold font-mono">
                        <label className="text-[#ccc] uppercase tracking-wider text-xs">REQUESTS LIMIT</label>
                        <span className="text-[#6C5CE7]">{slidingLimit} REQS</span>
                      </div>
                      <input 
                        type="range" min="1" max="30" step="1" 
                        value={slidingLimit}
                        onChange={(e) => setSlidingLimit(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-bold font-mono">
                        <label className="text-[#ccc] uppercase tracking-wider text-xs">WINDOW SIZE</label>
                        <span className="text-[#6C5CE7]">{slidingWindowMs / 1000}S</span>
                      </div>
                      <input 
                        type="range" min="5" max="60" step="5" 
                        value={slidingWindowMs / 1000}
                        onChange={(e) => setSlidingWindowMs(Number(e.target.value) * 1000)}
                        className="w-full"
                      />
                    </div>
                  </>
                )}

                {activeAlgo === 'token_bucket' && (
                  <>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-bold font-mono">
                        <label className="text-[#ccc] uppercase tracking-wider text-xs">BUCKET CAPACITY</label>
                        <span className="text-[#6C5CE7]">{tokenCapacity} TOKENS</span>
                      </div>
                      <input 
                        type="range" min="1" max="30" step="1" 
                        value={tokenCapacity}
                        onChange={(e) => setTokenCapacity(Number(e.target.value))}
                        className="w-full"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm font-bold font-mono">
                        <label className="text-[#ccc] uppercase tracking-wider text-xs">REFILL RATE</label>
                        <span className="text-[#6C5CE7]">{tokenRefillRate} TOKENS/S</span>
                      </div>
                      <input 
                        type="range" min="0.1" max="5.0" step="0.1" 
                        value={tokenRefillRate}
                        onChange={(e) => setTokenRefillRate(Number(e.target.value))}
                        className="w-full"
                      />
                      <span className="text-[#888] text-xs font-mono block uppercase tracking-wider">
                        +1 TOKEN EVERY <strong className="text-white">{(1 / tokenRefillRate).toFixed(1)}s</strong>
                      </span>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-6 border-t-2 border-[#2A2A2A]">
                <button
                  type="submit"
                  disabled={updating}
                  className="btn-brutal-accent w-full py-3.5 text-xs disabled:opacity-50"
                >
                  {updating ? 'APPLYING CHANGES...' : 'SAVE CONFIGURATION'}
                </button>
              </div>
            </CardContent>
          </Card>
        </form>

        {/* Right: Explanation */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="h-full flex flex-col justify-between">
            <CardHeader>
              <CardTitle>
                <HelpCircle className="h-5 w-5 text-[#6C5CE7]" />
                {exp.title}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6 flex-grow">
              <p className="text-[#ccc] text-sm leading-relaxed font-mono">
                {exp.desc}
              </p>
              
              <div className="bg-[#0A0A0A] border-2 border-[#2A2A2A] p-4 space-y-3">
                <span className="text-[10px] font-bold text-[#888] uppercase tracking-[0.15em] font-mono block">
                  IMPLEMENTATION HIGHLIGHTS
                </span>
                <ul className="space-y-2.5 text-xs text-[#ccc] font-mono">
                  {exp.bullets.map((b, idx) => (
                    <li key={idx} className="flex gap-2 items-start leading-relaxed">
                      <span className="w-4 h-4 bg-[#39FF88] border-2 border-black flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-2.5 w-2.5 text-black" />
                      </span>
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
            
            <div className="bg-[#6C5CE7]/8 border-2 border-[#6C5CE7]/30 p-4 flex gap-3 text-xs text-[#A29BFE] mt-6 font-mono">
              <AlertCircle className="h-4 w-4 text-[#6C5CE7] flex-shrink-0 mt-0.5" />
              <span className="uppercase tracking-wider text-[10px] leading-relaxed">
                Configuration updates instantly purge active keys in Redis / Memory Store, starting all counters fresh under new parameters.
              </span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

export default Settings;
