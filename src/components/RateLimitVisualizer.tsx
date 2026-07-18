import React, { useState, useEffect } from 'react';

interface RateLimitVisualizerProps {
  algorithm: 'fixed_window' | 'sliding_window' | 'token_bucket';
  state: any;
  config: any;
}

export const RateLimitVisualizer: React.FC<RateLimitVisualizerProps> = ({ algorithm, state, config }) => {
  const [now, setNow] = useState<number>(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 50);
    return () => clearInterval(timer);
  }, []);

  if (!state || !config) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[220px] text-[#555] text-xs font-mono uppercase tracking-wider">
        <p>Awaiting API queries to resolve state visualization...</p>
      </div>
    );
  }

  // 1. FIXED WINDOW
  if (algorithm === 'fixed_window') {
    const limit = config.fixed_limit;
    const count = state.count || 0;
    const windowMs = config.fixed_windowMs;
    const resetAt = state.resetAt || (now + windowMs);
    
    const timeRemaining = Math.max(0, resetAt - now);
    const timeProgress = windowMs > 0 ? (timeRemaining / windowMs) : 0;
    
    const radius = 64;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (timeProgress * circumference);
    
    const fillPercent = count / limit;
    let strokeColor = '#6C5CE7';
    if (fillPercent >= 1.0) strokeColor = '#FF4433';
    else if (fillPercent >= 0.7) strokeColor = '#FFC02E';

    return (
      <div className="flex flex-col items-center justify-center min-h-[220px] py-4">
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90">
            <circle 
              className="fill-none stroke-[#1A1A1A]" 
              strokeWidth="8"
              cx="72" 
              cy="72" 
              r={radius} 
            />
            <circle 
              className="fill-none" 
              strokeWidth="8"
              strokeLinecap="butt"
              cx="72" 
              cy="72" 
              r={radius} 
              style={{
                stroke: strokeColor,
                strokeDasharray: circumference,
                strokeDashoffset: strokeDashoffset,
                transition: 'all 0.1s linear'
              }}
            />
          </svg>
          <div className="absolute flex flex-col items-center justify-center text-center">
            <span className="text-2xl font-bold tracking-tight font-mono" style={{ color: strokeColor }}>
              {count} / {limit}
            </span>
            <span className="text-[10px] uppercase font-bold text-[#888] tracking-[0.15em] mt-0.5 font-mono">
              REQUESTS
            </span>
            <span className="text-[10px] font-bold text-[#555] font-mono mt-1">
              {(timeRemaining / 1000).toFixed(1)}s LEFT
            </span>
          </div>
        </div>
        <p className="text-xs text-[#888] mt-4 text-center font-mono uppercase tracking-wider">
          Fixed window resets in <strong>{((timeRemaining) / 1000).toFixed(1)}s</strong>
        </p>
      </div>
    );
  }

  // 2. SLIDING WINDOW
  if (algorithm === 'sliding_window') {
    const limit = config.sliding_limit;
    const windowMs = config.sliding_windowMs;
    const timestamps: number[] = state.timestamps || [];
    
    const activeTimestamps = timestamps.filter(t => now - t < windowMs);
    const count = activeTimestamps.length;
    
    const oldestTimestamp = activeTimestamps[0];
    const nextReleaseMs = oldestTimestamp ? (oldestTimestamp + windowMs - now) : 0;
    
    return (
      <div className="flex flex-col justify-center min-h-[220px] py-4 w-full px-2">
        <div className="space-y-4">
          <div className="flex justify-between items-center text-xs font-bold font-mono uppercase tracking-wider">
            <span className={count >= limit ? 'text-[#FF4433]' : 'text-[#ccc]'}>
              Rolling logs: {count} / {limit} filled slots
            </span>
            {count >= limit && nextReleaseMs > 0 && (
              <span className="text-[#FFC02E]">
                Next slot: {(nextReleaseMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
          
          {/* Timeline track — square corners */}
          <div className="relative h-3 bg-[#1A1A1A] border-2 border-[#2A2A2A] w-full">
            <div className="absolute inset-y-0 left-0 right-0 border-l-2 border-r-2 border-dashed border-[#FFC02E]/40 bg-[#FFC02E]/3"></div>
            
            {activeTimestamps.map((t, idx) => {
              const age = now - t;
              const position = (1 - age / windowMs) * 100;
              return (
                <div 
                  key={`${t}-${idx}`} 
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 bg-[#FFC02E] border-2 border-[#000]"
                  style={{ left: `${position}%` }}
                />
              );
            })}
          </div>

          <div className="flex justify-between text-[10px] text-[#555] font-bold font-mono uppercase tracking-wider">
            <span>-{(windowMs / 1000)}s WINDOW START</span>
            <span>NOW</span>
          </div>
        </div>
        <p className="text-xs text-[#888] mt-6 text-center font-mono uppercase tracking-wider leading-relaxed">
          Request events slide leftward. Once they cross the window start line, the slot clears.
        </p>
      </div>
    );
  }

  // 3. TOKEN BUCKET
  if (algorithm === 'token_bucket') {
    const capacity = config.token_capacity;
    const refillRate = config.token_refillRate;
    const lastRefilled = state.lastRefilled || now;
    const startTokens = state.tokens ?? capacity;

    const elapsedSeconds = (now - lastRefilled) / 1000;
    const currentTokens = Math.min(capacity, startTokens + (elapsedSeconds * refillRate));
    
    const fillPercent = (currentTokens / capacity) * 100;
    
    let liquidColor = 'bg-[#39FF88]/30 border-t-[#39FF88]';
    let textColor = 'text-[#39FF88]';
    if (currentTokens < 1) {
      liquidColor = 'bg-[#FF4433]/30 border-t-[#FF4433]';
      textColor = 'text-[#FF4433]';
    } else if (currentTokens < capacity * 0.4) {
      liquidColor = 'bg-[#FFC02E]/30 border-t-[#FFC02E]';
      textColor = 'text-[#FFC02E]';
    }

    const timeToNext = refillRate > 0 && currentTokens < capacity ? (1 - (currentTokens % 1)) / refillRate : 0;

    return (
      <div className="flex flex-col items-center justify-center min-h-[220px] py-4 w-full">
        <div className="flex gap-10 items-center w-full max-w-[280px]">
          {/* Cylinder — square bottom */}
          <div className="relative w-20 h-36 border-2 border-[#2A2A2A] bg-[#0A0A0A] overflow-hidden flex flex-col justify-end">
            <div 
              className={`bucket-liquid w-full border-t-2 ${liquidColor}`}
              style={{ height: `${fillPercent}%` }}
            />
            {currentTokens >= 0.5 && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute w-2 h-2 bg-[#FFC02E]/40 animate-float-up" style={{ bottom: '10px', left: '20%', animationDelay: '0.2s' }} />
                <div className="absolute w-2 h-2 bg-[#FFC02E]/40 animate-float-up" style={{ bottom: '20px', left: '60%', animationDelay: '0.7s' }} />
                {currentTokens >= 2 && (
                  <div className="absolute w-2.5 h-2.5 bg-[#FFC02E]/40 animate-float-up" style={{ bottom: '40px', left: '40%', animationDelay: '1.3s' }} />
                )}
              </div>
            )}
          </div>

          {/* Readout */}
          <div className="flex-grow">
            <div className="flex flex-col">
              <span className={`text-2xl font-bold font-mono tracking-tight ${textColor}`}>
                {currentTokens.toFixed(3)}
              </span>
              <span className="text-[10px] uppercase font-bold text-[#888] tracking-[0.15em] mt-0.5 font-mono">
                TOKENS / CAPACITY
              </span>
              <span className="text-[10px] font-bold text-[#555] font-mono mt-1 block">
                REFILL: +{refillRate}/s
              </span>
              {currentTokens < capacity && refillRate > 0 ? (
                <span className="text-[10px] text-[#6C5CE7] font-mono font-bold mt-1 block">
                  NEXT TOKEN: {timeToNext.toFixed(1)}s
                </span>
              ) : (
                <span className="text-[10px] text-[#555] font-mono font-bold mt-1 block">
                  FULLY CHARGED
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
export default RateLimitVisualizer;
