import React, { useEffect, useRef, useState } from 'react';
import { Camera, FrameAnalysis } from '../types';
import { analyzeFrame, applyEnhancement, detectMotion } from '../services/imageProcessor';
import { Maximize2, Minimize2, Settings, Shield, Zap, AlertCircle, Trash2, Power, PowerOff, Activity, Wifi, Clock, Monitor } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';

interface CameraFeedProps {
  camera: Camera;
  onEvent?: (cameraId: string, thumbnail: string) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onAnalysisUpdate?: (analysis: FrameAnalysis) => void;
  isFocused?: boolean;
  onFocus?: () => void;
  onDelete?: () => void;
  onTogglePower?: () => void;
  onToggleFullscreen?: () => void;
  viewMode?: 'grid' | 'list';
}

export const CameraFeed: React.FC<CameraFeedProps> = ({ 
  camera, 
  onEvent, 
  isExpanded, 
  onToggleExpand,
  onAnalysisUpdate,
  isFocused,
  onFocus,
  onDelete,
  onTogglePower,
  onToggleFullscreen,
  viewMode = 'grid'
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const enhancedCanvasRef = useRef<HTMLCanvasElement>(null);
  const [analysis, setAnalysis] = useState<FrameAnalysis | null>(null);
  const [isMotionDetected, setIsMotionDetected] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const prevFrameRef = useRef<ImageData | null>(null);
  const lastEventTime = useRef<number>(0);

  const lastAnalysisTime = useRef<number>(0);
  const [telemetry, setTelemetry] = useState({ bitrate: 0, fps: 0, latency: 0 });
  const [uptime, setUptime] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (camera.enabled && camera.status === 'online') {
      interval = setInterval(() => {
        setUptime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [camera.enabled, camera.status]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (camera.status === 'online' && camera.enabled) {
        setTelemetry({
          bitrate: 3.5 + Math.random() * 1.2,
          fps: 29 + Math.round(Math.random() * 2),
          latency: 10 + Math.round(Math.random() * 5)
        });
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [camera.status, camera.enabled]);

  const requestCamera = async () => {
    try {
      setPermissionError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      if (videoRef.current) {
        // Stop any existing tracks before setting new ones
        const currentStream = videoRef.current.srcObject as MediaStream;
        if (currentStream) {
          currentStream.getTracks().forEach(track => track.stop());
        }
        
        videoRef.current.srcObject = stream;
        // Only play if the video is not already playing
        if (videoRef.current.paused) {
          await videoRef.current.play().catch(err => {
            if (err.name !== 'AbortError') console.error("Play error:", err);
          });
        }
      }
    } catch (err: any) {
      console.error("Webcam access error:", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setPermissionError("Camera access denied. Please enable it in your browser settings.");
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setPermissionError("No camera device found.");
      } else {
        setPermissionError("Could not access webcam. Please check your connection.");
      }
    }
  };

  useEffect(() => {
    if (camera.type === 'webcam') {
      requestCamera();
    }
  }, [camera.type]);

  useEffect(() => {
    let animationFrameId: number;
    const process = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const enhancedCanvas = enhancedCanvasRef.current;

      if (video && canvas && enhancedCanvas && video.readyState === video.HAVE_ENOUGH_DATA) {
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const enhancedCtx = enhancedCanvas.getContext('2d');

        if (ctx && enhancedCtx) {
          canvas.width = video.videoWidth / 2;
          canvas.height = video.videoHeight / 2;
          enhancedCanvas.width = canvas.width;
          enhancedCanvas.height = canvas.height;

          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          // Throttle analysis to ~10fps to prevent UI lag and infinite loops
          const now = Date.now();
          if (now - lastAnalysisTime.current > 100) {
            const currentAnalysis = analyzeFrame(ctx, canvas.width, canvas.height);
            setAnalysis(currentAnalysis);
            if (isFocused) {
              onAnalysisUpdate?.(currentAnalysis);
            }
            lastAnalysisTime.current = now;
          }

          // Adaptive Logic
          const activeSettings = { ...camera.settings };
          if (camera.enhancementMode === 'auto' && analysis) {
            if (analysis.classification === 'low-light') {
              activeSettings.gamma = 1.8;
              activeSettings.clahe = true;
            } else if (analysis.classification === 'low-contrast') {
              activeSettings.clahe = true;
            }
          }

          applyEnhancement(ctx, enhancedCtx, canvas.width, canvas.height, activeSettings);

          // Motion Detection
          const currFrame = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const motion = detectMotion(prevFrameRef.current, currFrame);
          setIsMotionDetected(motion);
          prevFrameRef.current = currFrame;

          if (motion && Date.now() - lastEventTime.current > 5000) {
            lastEventTime.current = Date.now();
            onEvent?.(camera.id, enhancedCanvas.toDataURL('image/jpeg', 0.7));
          }
        }
      }
      animationFrameId = requestAnimationFrame(process);
    };

    process();
    return () => cancelAnimationFrame(animationFrameId);
  }, [camera.id, camera.settings, camera.enhancementMode, onEvent]);

  return (
    <div 
      onClick={onFocus}
      className={cn(
      "relative group glass-panel rounded-2xl overflow-hidden transition-all duration-500 cursor-pointer",
      viewMode === 'list' ? "flex h-40" : "flex flex-col",
      isExpanded ? "col-span-full row-span-2" : "",
      isFocused ? "border-emerald-500/50 shadow-2xl shadow-emerald-500/10" : "border-white/5"
    )}>
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-30 p-4 bg-gradient-to-b from-[var(--bg-primary)]/90 via-[var(--bg-primary)]/40 to-transparent flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className={cn("w-2 h-2 rounded-full", camera.status === 'online' ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" : "bg-red-500")} />
            {camera.status === 'online' && <div className="absolute inset-0 bg-emerald-500 rounded-full animate-ping opacity-40" />}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-[0.2em]">{camera.name}</span>
              <div className="flex items-center gap-1.5 px-2 py-0.5 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-md">
                <div className={cn("w-1.5 h-1.5 rounded-full", camera.status === 'online' ? "bg-emerald-500" : "bg-red-500")} />
                <span className="text-[9px] font-mono text-[var(--text-secondary)] uppercase tracking-tighter">
                  {camera.status === 'online' ? 'Signal: 100%' : 'No Signal'}
                </span>
                {camera.status === 'online' && (
                  <div className="flex gap-0.5 ml-1">
                    {[1, 2, 3, 4].map(i => (
                      <div key={i} className="w-0.5 h-2 bg-emerald-500/50 rounded-full" />
                    ))}
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 max-w-2xl">
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] font-mono text-[var(--text-secondary)] uppercase tracking-widest">{camera.type} node</span>
                <div className="w-1 h-1 bg-[var(--border-primary)] rounded-full" />
                <span className="text-[9px] font-mono text-[var(--text-secondary)]/70 uppercase tracking-widest">ID: {camera.id.slice(0, 8)}</span>
                <div className="w-1 h-1 bg-[var(--border-primary)] rounded-full" />
                <span className="text-[9px] font-mono text-[var(--text-secondary)]/70 uppercase tracking-widest">LOC: ZONE_{Math.floor(Math.random() * 9) + 1}</span>
              </div>

              {camera.status === 'online' && camera.enabled && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-l border-[var(--border-primary)] pl-3">
                  <div className="flex items-center gap-1">
                    <Activity size={10} className="text-emerald-500/50" />
                    <span className="text-[9px] font-mono text-[var(--text-secondary)]">{telemetry.fps} FPS</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Wifi size={10} className="text-emerald-500/50" />
                    <span className="text-[9px] font-mono text-[var(--text-secondary)]">{telemetry.bitrate.toFixed(1)} MBPS</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Zap size={10} className="text-emerald-500/50" />
                    <span className="text-[9px] font-mono text-[var(--text-secondary)]">{telemetry.latency}MS</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock size={10} className="text-emerald-500/50" />
                    <span className="text-[9px] font-mono text-[var(--text-secondary)]/80">UP: {Math.floor(uptime / 60)}m {uptime % 60}s</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-1.5 py-0.5 bg-emerald-500/5 rounded border border-emerald-500/10">
                    <span className="text-[8px] font-mono text-emerald-500/70">LOAD: {40 + Math.floor(Math.random() * 20)}%</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-1.5 py-0.5 bg-emerald-500/5 rounded border border-emerald-500/10">
                    <span className="text-[8px] font-mono text-emerald-500/70">TEMP: {38 + Math.floor(Math.random() * 5)}°C</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-1.5 py-0.5 bg-emerald-500/5 rounded border border-emerald-500/10">
                    <span className="text-[8px] font-mono text-emerald-500/70">DISK: 12%</span>
                  </div>
                  <div className="flex items-center gap-1.5 px-1.5 py-0.5 bg-blue-500/5 rounded border border-blue-500/10">
                    <span className="text-[8px] font-mono text-blue-500/70">NET: STABLE</span>
                  </div>
                </div>
              )}
            </div>
          </div>
          {isMotionDetected && (
            <div className="flex items-center gap-2 px-2 py-0.5 bg-red-500/10 border border-red-500/20 rounded-full">
              <div className="w-1 h-1 bg-red-500 rounded-full animate-pulse" />
              <span className="text-[7px] font-bold text-red-500 uppercase tracking-widest">REC</span>
            </div>
          )}
          {isMotionDetected && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex items-center gap-1.5 px-2 py-0.5 bg-red-500/10 text-red-500 text-[9px] font-bold rounded-full border border-red-500/20"
            >
              <div className="w-1 h-1 bg-red-500 rounded-full animate-pulse" />
              MOTION DETECTED
            </motion.div>
          )}
        </div>
        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0">
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onTogglePower?.();
            }}
            className={cn(
              "p-2 rounded-xl transition-all border",
              camera.enabled ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-500" : "bg-zinc-900 border-white/5 text-zinc-600"
            )}
            title={camera.enabled ? "Deactivate" : "Activate"}
          >
            {camera.enabled ? <Power size={14} /> : <PowerOff size={14} />}
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.();
            }}
            className="p-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 hover:bg-red-500 hover:text-white transition-all"
            title="Remove Node"
          >
            <Trash2 size={14} />
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onToggleFullscreen?.();
            }}
            className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all"
            title="Full View"
          >
            <Monitor size={14} />
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand?.();
            }}
            className="p-2 rounded-xl bg-white/10 border border-white/10 text-white hover:bg-white hover:text-black transition-all"
            title={isExpanded ? "Collapse" : "Expand"}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Health Bar */}
      {camera.status === 'online' && camera.enabled && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-zinc-900 z-30">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="h-full bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]"
          />
        </div>
      )}

      {/* Main View */}
      <div className={cn(
        "grid relative", 
        viewMode === 'list' ? "flex-1 grid-cols-2" : (isExpanded ? "grid-cols-2" : "grid-cols-1")
      )}>
        {!camera.enabled && (
          <div className="absolute inset-0 z-20 bg-[#050505]/95 flex flex-col items-center justify-center gap-4 backdrop-blur-xl">
            <div className="w-16 h-16 rounded-3xl bg-zinc-900 flex items-center justify-center border border-white/5 shadow-2xl">
              <PowerOff size={24} className="text-zinc-700" />
            </div>
            <div className="text-center space-y-1">
              <p className="text-[11px] font-bold text-zinc-400 uppercase tracking-[0.2em]">Node Offline</p>
              <p className="text-[9px] text-zinc-600 uppercase tracking-widest">Awaiting power signal</p>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onTogglePower?.();
              }}
              className="mt-2 px-8 py-2.5 bg-white text-black text-[10px] font-bold rounded-xl tracking-widest transition-all hover:bg-emerald-500 active:scale-95"
            >
              POWER ON
            </button>
          </div>
        )}
        <div className="relative aspect-video bg-black/40">
          <video ref={videoRef} autoPlay playsInline muted className="hidden" />
          {permissionError ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center bg-[#050505]">
              <AlertCircle size={32} className="text-red-500/50 mb-4" />
              <p className="text-[10px] text-zinc-500 uppercase tracking-widest leading-relaxed max-w-[200px]">{permissionError}</p>
              <button 
                onClick={requestCamera}
                className="mt-6 px-6 py-2 bg-zinc-900 border border-white/10 hover:border-emerald-500/50 text-white text-[9px] font-bold rounded-xl transition-all uppercase tracking-widest"
              >
                RETRY HANDSHAKE
              </button>
            </div>
          ) : (
            <>
              <canvas ref={canvasRef} className="w-full h-full object-cover opacity-40 grayscale" />
              <div className="absolute bottom-4 left-4 flex items-center gap-2 px-2.5 py-1 bg-black/60 backdrop-blur-md rounded-lg border border-white/5">
                <div className="w-1 h-1 bg-zinc-500 rounded-full" />
                <span className="text-[9px] text-zinc-400 font-mono uppercase tracking-widest">RAW_INPUT</span>
              </div>
            </>
          )}
        </div>
        
        <div className="relative aspect-video bg-black/20 border-l border-white/5">
          <canvas ref={enhancedCanvasRef} className="w-full h-full object-cover" />
          
          {isMotionDetected && (
            <div className="absolute inset-0 border-2 border-red-500/20 pointer-events-none">
              <div className="absolute top-4 right-4 w-24 h-24 border border-red-500/40 bg-red-500/5 animate-pulse" />
              <div className="absolute bottom-12 left-20 w-32 h-20 border border-red-500/40 bg-red-500/5 animate-pulse" />
            </div>
          )}

          <div className="absolute bottom-4 left-4 flex items-center gap-2 px-2.5 py-1 bg-emerald-500/10 backdrop-blur-md rounded-lg border border-emerald-500/20">
            <div className="w-1 h-1 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-[9px] text-emerald-500 font-bold uppercase tracking-widest">ENHANCED_FEED</span>
          </div>
          
          {/* Analysis Overlay */}
          {analysis && (
            <div className="absolute top-16 right-4 flex flex-col gap-2">
              <div className="px-3 py-1.5 bg-black/60 backdrop-blur-xl rounded-xl text-[9px] text-white flex items-center gap-3 border border-white/10 shadow-2xl">
                <Zap size={12} className="text-emerald-500" />
                <span className="font-mono tracking-widest">LUM: {Math.round(analysis.brightness)}</span>
              </div>
              <div className={cn(
                "px-3 py-1.5 bg-black/60 backdrop-blur-xl rounded-xl text-[9px] flex items-center gap-3 border border-white/10 shadow-2xl",
                analysis.classification === 'low-light' ? "text-orange-500" : "text-emerald-500"
              )}>
                <Shield size={12} />
                <span className="font-mono tracking-widest uppercase">{analysis.classification}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer Info (Only if expanded) */}
      {isExpanded && (
        <div className="p-8 bg-black/40 border-t border-white/5 grid grid-cols-3 gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-1 h-3 bg-emerald-500 rounded-full" />
              <h4 className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em]">Processing Params</h4>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 bg-zinc-900/50 rounded-xl border border-white/5">
                <p className="text-[8px] text-zinc-600 uppercase tracking-widest mb-1">Gamma Correction</p>
                <p className="text-xs font-mono text-zinc-300">{camera.settings.gamma}</p>
              </div>
              <div className="p-3 bg-zinc-900/50 rounded-xl border border-white/5">
                <p className="text-[8px] text-zinc-600 uppercase tracking-widest mb-1">CLAHE Enhancement</p>
                <p className={cn("text-xs font-mono", camera.settings.clahe ? "text-emerald-500" : "text-zinc-500")}>{camera.settings.clahe ? 'ACTIVE' : 'INACTIVE'}</p>
              </div>
            </div>
          </div>
          <div className="col-span-2 flex items-end justify-end gap-4">
            <div className="text-right">
              <p className="text-[9px] text-zinc-600 uppercase tracking-widest">Resolution</p>
              <p className="text-sm font-mono text-zinc-300">1280x720 @ 30FPS</p>
            </div>
            <div className="h-8 w-px bg-white/5" />
            <div className="text-right">
              <p className="text-[9px] text-zinc-600 uppercase tracking-widest">Bitrate</p>
              <p className="text-sm font-mono text-zinc-300">4.2 MBPS</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
