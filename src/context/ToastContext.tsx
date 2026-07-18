import React, { createContext, useContext, useState, useCallback } from 'react';
import { X, CheckCircle2, AlertTriangle, AlertCircle, Info } from 'lucide-react';

export type ToastType = 'success' | 'warning' | 'danger' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContextType {
  toast: (message: string, type?: ToastType) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

const TOAST_BORDER_COLORS: Record<ToastType, string> = {
  success: 'border-l-[#39FF88]',
  warning: 'border-l-[#FFC02E]',
  danger: 'border-l-[#FF4433]',
  info: 'border-l-[#6C5CE7]'
};

const TOAST_ICONS: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 className="h-5 w-5 text-[#39FF88]" />,
  warning: <AlertTriangle className="h-5 w-5 text-[#FFC02E]" />,
  danger: <AlertCircle className="h-5 w-5 text-[#FF4433]" />,
  info: <Info className="h-5 w-5 text-[#6C5CE7]" />
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const toast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => [...prev, { id, type, message }]);
    
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {/* Toast Render Area */}
      <div className="fixed bottom-5 right-5 z-[9999] flex flex-col gap-3 max-w-sm w-full">
        {toasts.map(t => (
          <div 
            key={t.id} 
            className={`flex items-start gap-3 bg-[#121212] border-2 border-[#2A2A2A] border-l-4 ${TOAST_BORDER_COLORS[t.type]} p-4 shadow-[4px_4px_0px_#000]`}
            style={{ animation: 'brutalSlideIn 100ms linear' }}
          >
            <div className="flex-shrink-0 mt-0.5">
              {TOAST_ICONS[t.type]}
            </div>
            <div className="flex-grow text-sm text-[#F0F0F0] font-bold font-mono">
              {t.message}
            </div>
            <button 
              onClick={() => removeToast(t.id)}
              className="text-[#888] hover:text-white border-2 border-transparent hover:border-[#444] p-0.5 transition-all duration-100 focus:outline-none"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
