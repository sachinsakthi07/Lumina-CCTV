import React, { useState } from 'react';
import { X, Camera as CameraIcon, Link, Video } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera } from '../types';
import { cn } from '../lib/utils';

interface AddCameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (camera: Partial<Camera>) => void;
}

export const AddCameraModal: React.FC<AddCameraModalProps> = ({ isOpen, onClose, onAdd }) => {
  const [name, setName] = useState('');
  const [type, setType] = useState<'webcam' | 'file'>('webcam');
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd({
      name,
      type,
      url: type === 'webcam' ? 'webcam' : url,
      status: 'online',
      enabled: true,
      enhancementMode: 'auto',
      settings: { gamma: 1.0, clahe: true, noiseReduction: false, sharpen: false }
    });
    setName('');
    setUrl('');
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/90 backdrop-blur-xl"
          />
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="relative w-full max-w-md bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-[2rem] shadow-2xl overflow-hidden tech-border"
          >
            <div className="p-8 border-b border-[var(--border-primary)] flex justify-between items-center bg-[var(--bg-secondary)]/20">
              <div className="flex flex-col gap-1">
                <h3 className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-[0.2em]">Initialize Node</h3>
                <span className="text-[8px] font-mono text-[var(--text-secondary)] uppercase tracking-widest">Surveillance Infrastructure</span>
              </div>
              <button onClick={onClose} className="p-3 hover:bg-[var(--text-primary)]/5 rounded-2xl transition-all text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-8 space-y-8">
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] ml-1">Node Identifier</label>
                <input 
                  required
                  type="text" 
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="E.G. PERIMETER_NORTH"
                  className="w-full bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl px-6 py-4 text-xs font-mono focus:outline-none focus:border-emerald-500/50 transition-all placeholder:text-[var(--text-secondary)]/30 text-[var(--text-primary)]"
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] ml-1">Protocol Type</label>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setType('webcam')}
                    className={`flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border transition-all group ${
                      type === 'webcam' ? 'bg-emerald-500/5 border-emerald-500/50 text-emerald-500' : 'bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]/20'
                    }`}
                  >
                    <CameraIcon size={20} className={cn("transition-transform", type === 'webcam' && "scale-110")} />
                    <span className="text-[9px] font-bold uppercase tracking-widest">Local Node</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setType('file')}
                    className={`flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border transition-all group ${
                      type === 'file' ? 'bg-emerald-500/5 border-emerald-500/50 text-emerald-500' : 'bg-[var(--bg-secondary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--text-secondary)]/20'
                    }`}
                  >
                    <Video size={20} className={cn("transition-transform", type === 'file' && "scale-110")} />
                    <span className="text-[9px] font-bold uppercase tracking-widest">Remote Stream</span>
                  </button>
                </div>
              </div>

              {type === 'file' && (
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em] ml-1">Endpoint URL</label>
                  <div className="relative">
                    <Link size={14} className="absolute left-6 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
                    <input 
                      required
                      type="url" 
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder="HTTPS://STREAM.LUMINA.SYSTEMS/NODE_01"
                      className="w-full bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl pl-14 pr-6 py-4 text-xs font-mono focus:outline-none focus:border-emerald-500/50 transition-all placeholder:text-[var(--text-secondary)]/30 text-[var(--text-primary)]"
                    />
                  </div>
                </div>
              )}

              <button 
                type="submit"
                className="w-full bg-[var(--text-primary)] text-[var(--bg-primary)] font-bold py-4 rounded-2xl transition-all mt-4 shadow-2xl shadow-black/5 hover:bg-emerald-500 hover:text-white active:scale-[0.98] text-[10px] tracking-[0.2em] uppercase"
              >
                Register Infrastructure
              </button>

              <div className="mt-8 pt-8 border-t border-[var(--border-primary)] space-y-4">
                <div className="flex items-center gap-3 text-emerald-500/50">
                  <div className="w-1 h-3 bg-emerald-500/50 rounded-full" />
                  <h4 className="text-[9px] font-bold uppercase tracking-[0.2em]">Integration Protocol</h4>
                </div>
                <div className="space-y-3 text-[10px] text-[var(--text-secondary)] leading-relaxed font-medium">
                  <p>To integrate physical CCTV hardware:</p>
                  <div className="space-y-2">
                    <div className="flex gap-3">
                      <span className="text-emerald-500/30 font-mono">01</span>
                      <p>Deploy an <span className="text-[var(--text-primary)]">RTSP Proxy</span> (go2rtc) for WebRTC conversion.</p>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-emerald-500/30 font-mono">02</span>
                      <p>Ensure the endpoint is reachable via <span className="text-[var(--text-primary)]">SSL/TLS</span>.</p>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
