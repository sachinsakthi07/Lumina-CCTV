import React, { useState, useEffect } from 'react';
import { Camera, SecurityEvent, FrameAnalysis } from './types';
import { CameraFeed } from './components/CameraFeed';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { AddCameraModal } from './components/AddCameraModal';
import { 
  LayoutGrid, 
  Shield, 
  Bell, 
  Settings, 
  Plus, 
  Activity, 
  History,
  Camera as CameraIcon,
  Search,
  ChevronRight,
  Monitor,
  Zap,
  List,
  LogOut,
  LogIn,
  AlertCircle,
  X,
  Sun,
  Moon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { supabase } from './lib/supabase';
import { User } from '@supabase/supabase-js';

export default function App() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [expandedCameraId, setExpandedCameraId] = useState<string | null>(null);
  const [focusedCameraId, setFocusedCameraId] = useState<string | null>(null);
  const [activeAnalysis, setActiveAnalysis] = useState<FrameAnalysis | null>(null);
  const [activeTab, setActiveTab] = useState<'monitor' | 'events' | 'settings'>('monitor');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [fullscreenCameraId, setFullscreenCameraId] = useState<string | null>(null);

  useEffect(() => {
    if (theme === 'light') {
      document.documentElement.classList.add('light');
    } else {
      document.documentElement.classList.remove('light');
    }
  }, [theme]);

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const [authError, setAuthError] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (error) setAuthError(error.message);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) setAuthError(error.message);
    setLoading(false);
  };

  const handleEmailSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: username,
        }
      }
    });
    if (error) {
      setAuthError(error.message);
    } else {
      setAuthError("Check your email for the confirmation link!");
    }
    setLoading(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const mapCameraFromDB = (dbCamera: any): Camera => ({
    id: dbCamera.id,
    name: dbCamera.name,
    url: dbCamera.url,
    type: dbCamera.type,
    status: dbCamera.status,
    enabled: dbCamera.enabled,
    enhancementMode: dbCamera.enhancement_mode || 'auto',
    settings: dbCamera.settings
  });

  const mapCameraToDB = (camera: Partial<Camera>) => {
    const { enhancementMode, ...rest } = camera;
    const dbObj: any = { ...rest };
    if (enhancementMode) dbObj.enhancement_mode = enhancementMode;
    return dbObj;
  };

  const handleAddCamera = async (cameraData: Partial<Camera>) => {
    if (!user) return;
    setDbError(null);
    const { data, error } = await supabase
      .from('cameras')
      .insert([mapCameraToDB({ ...cameraData, user_id: user.id } as any)])
      .select()
      .single();
    
    if (error) {
      console.error('Error adding camera:', error);
      setDbError(`Failed to add camera: ${error.message}`);
      return;
    }
    // We don't manually update state here anymore, the subscription will handle it
    // This prevents the duplicate key error
    if (!focusedCameraId) setFocusedCameraId(data.id);
  };

  const handleDeleteCamera = async (id: string) => {
    const { error } = await supabase
      .from('cameras')
      .delete()
      .eq('id', id);
    
    if (error) {
      console.error('Error deleting camera:', error);
      return;
    }
    setCameras(prev => prev.filter(c => c.id !== id));
    if (focusedCameraId === id) setFocusedCameraId(null);
  };

  const handleTogglePower = async (id: string) => {
    const camera = cameras.find(c => c.id === id);
    if (!camera) return;

    setDbError(null);
    const { data, error } = await supabase
      .from('cameras')
      .update({ enabled: !camera.enabled })
      .eq('id', id)
      .select()
      .single();
    
    if (error) {
      console.error('Error toggling power:', error);
      setDbError(`Failed to toggle power: ${error.message}`);
      return;
    }
    setCameras(prev => prev.map(c => c.id === id ? mapCameraFromDB(data) : c));
  };

  const handleNewEvent = React.useCallback(async (cameraId: string, thumbnail: string) => {
    if (!user) return;
    const camera = cameras.find(c => c.id === cameraId);
    const { data, error } = await supabase
      .from('security_events')
      .insert([{
        user_id: user.id,
        camera_id: cameraId,
        type: 'motion',
        thumbnail,
        description: `Motion detected in ${camera?.name || 'Unknown Area'}`
      }])
      .select()
      .single();

    if (error) {
      console.error('Error saving event:', error);
      // We don't set dbError here to avoid spamming the UI during motion
    }
  }, [cameras, user]);

  const handleAnalysisUpdate = React.useCallback((analysis: FrameAnalysis) => {
    setActiveAnalysis(analysis);
  }, []);

  useEffect(() => {
    if (!user) return;

    // Initial Fetch
    const fetchData = async () => {
      const { data: camerasData, error: camError } = await supabase
        .from('cameras')
        .select('*')
        .order('created_at', { ascending: true });
      
      const { data: eventsData, error: evError } = await supabase
        .from('security_events')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(50);

      if (camError) setDbError(`Fetch Error: ${camError.message}`);
      if (evError) setDbError(`Fetch Error: ${evError.message}`);

      if (camerasData) {
        setCameras(camerasData.map(mapCameraFromDB));
        if (camerasData.length > 0 && !focusedCameraId) {
          setFocusedCameraId(camerasData[0].id);
        }
      }
      if (eventsData) {
        setEvents(eventsData.map(e => ({
          id: e.id,
          cameraId: e.camera_id,
          timestamp: new Date(e.timestamp).getTime(),
          type: e.type,
          thumbnail: e.thumbnail,
          description: e.description
        })));
      }
    };

    fetchData();

    // Real-time Subscriptions
    const camerasChannel = supabase
      .channel('cameras-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cameras' }, (payload) => {
        if (payload.eventType === 'INSERT') {
          const newCam = mapCameraFromDB(payload.new);
          setCameras(prev => prev.some(c => c.id === newCam.id) ? prev : [...prev, newCam]);
        } else if (payload.eventType === 'UPDATE') {
          setCameras(prev => prev.map(c => c.id === payload.new.id ? mapCameraFromDB(payload.new) : c));
        } else if (payload.eventType === 'DELETE') {
          setCameras(prev => prev.filter(c => c.id !== payload.old.id));
        }
      })
      .subscribe();

    const eventsChannel = supabase
      .channel('events-changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'security_events' }, (payload) => {
        const newEvent = payload.new;
        setEvents(prev => {
          if (prev.some(e => e.id === newEvent.id)) return prev;
          return [{
            id: newEvent.id,
            cameraId: newEvent.camera_id,
            timestamp: new Date(newEvent.timestamp).getTime(),
            type: newEvent.type,
            thumbnail: newEvent.thumbnail,
            description: newEvent.description
          }, ...prev].slice(0, 50);
        });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(camerasChannel);
      supabase.removeChannel(eventsChannel);
    };
  }, [user]);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center p-4 contrast-grid overflow-hidden relative">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/5 rounded-full blur-[120px] pointer-events-none" />
        
        <div className="w-full max-w-md space-y-12 relative z-10">
          <div className="text-center space-y-8">
            <div className="mx-auto w-24 h-24 bg-emerald-500 rounded-[2.5rem] flex items-center justify-center shadow-2xl shadow-emerald-500/40 relative group">
              <Shield className="text-black" size={48} />
              <div className="absolute inset-0 bg-emerald-500 rounded-[2.5rem] animate-ping opacity-20 group-hover:opacity-40 transition-opacity" />
            </div>
            <div className="space-y-3">
              <h1 className="text-5xl font-bold tracking-[0.2em] text-white uppercase">LUMINA</h1>
              <p className="text-[10px] font-mono text-emerald-500 uppercase tracking-[0.5em]">AI SURVEILLANCE INFRASTRUCTURE</p>
            </div>
          </div>
          
          <div className="glass-panel rounded-[2.5rem] p-10 border border-white/10 shadow-2xl relative overflow-hidden tech-border">
            <form onSubmit={authMode === 'login' ? handleEmailLogin : handleEmailSignUp} className="space-y-8">
              {authMode === 'signup' && (
                <div className="space-y-3">
                  <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] ml-1">Node Operator</label>
                  <input 
                    type="text" 
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-6 py-4 text-xs font-mono focus:outline-none focus:border-emerald-500/50 transition-all placeholder:text-zinc-800"
                    placeholder="OPERATOR_NAME"
                    required
                  />
                </div>
              )}
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] ml-1">Access Credentials</label>
                <input 
                  type="email" 
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-6 py-4 text-xs font-mono focus:outline-none focus:border-emerald-500/50 transition-all placeholder:text-zinc-800"
                  placeholder="EMAIL_ADDRESS"
                  required
                />
              </div>
              <div className="space-y-3">
                <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] ml-1">Security Key</label>
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-zinc-900/50 border border-white/5 rounded-2xl px-6 py-4 text-xs font-mono focus:outline-none focus:border-emerald-500/50 transition-all placeholder:text-zinc-800"
                  placeholder="••••••••"
                  required
                />
              </div>

              <button 
                type="submit"
                disabled={loading}
                className="w-full bg-white text-black font-bold py-5 rounded-2xl transition-all shadow-2xl shadow-white/5 hover:bg-emerald-500 active:scale-[0.98] text-[10px] tracking-[0.3em] uppercase disabled:opacity-50"
              >
                {loading ? 'INITIALIZING...' : authMode === 'login' ? 'ESTABLISH CONNECTION' : 'REGISTER NODE'}
              </button>

              {authError && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`p-5 rounded-2xl text-[10px] font-mono tracking-wider border ${authError.includes('Check your email') ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-500' : 'bg-red-500/5 border-red-500/20 text-red-500'}`}
                >
                  <p className="font-bold uppercase mb-1">{authError.includes('Check your email') ? 'SUCCESS' : 'PROTOCOL_ERROR'}</p>
                  <p className="opacity-70 leading-relaxed">{authError}</p>
                </motion.div>
              )}
            </form>

            <div className="mt-10 text-center">
              <button 
                onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
                className="text-zinc-600 hover:text-emerald-500 text-[10px] font-bold uppercase tracking-[0.2em] transition-colors"
              >
                {authMode === 'login' ? "Request Access Node" : "Existing Operator Login"}
              </button>
            </div>
          </div>

          <div className="pt-8 space-y-6">
            <div className="flex items-center gap-4">
              <div className="h-px bg-white/5 flex-1" />
              <p className="text-[9px] text-zinc-700 uppercase tracking-[0.3em] font-bold">Infrastructure Setup</p>
              <div className="h-px bg-white/5 flex-1" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-zinc-900/30 border border-white/5 rounded-2xl space-y-2">
                <p className="text-[8px] text-zinc-600 uppercase tracking-widest font-bold">Step 01</p>
                <p className="text-[10px] text-zinc-500 leading-relaxed">Enable <span className="text-zinc-300">Email Provider</span> in Supabase.</p>
              </div>
              <div className="p-5 bg-zinc-900/30 border border-white/5 rounded-2xl space-y-2">
                <p className="text-[8px] text-zinc-600 uppercase tracking-widest font-bold">Step 02</p>
                <p className="text-[10px] text-zinc-500 leading-relaxed">Disable <span className="text-zinc-300">Email Confirmation</span> for instant access.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)] font-sans selection:bg-emerald-500/30 contrast-grid transition-colors duration-300">
      {/* Sidebar Navigation */}
      <nav className="fixed left-0 top-0 bottom-0 w-20 glass-panel border-r border-[var(--border-primary)] flex flex-col items-center py-8 gap-12 z-50">
        <div className="relative group">
          <div className="w-12 h-12 bg-emerald-500 rounded-2xl flex items-center justify-center shadow-2xl shadow-emerald-500/40 transition-transform group-hover:scale-110">
            <Shield className="text-black" size={24} />
          </div>
          <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-black rounded-full border-2 border-emerald-500 flex items-center justify-center">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
          </div>
        </div>
        
        <div className="flex flex-col gap-6">
          <NavButton 
            active={activeTab === 'monitor'} 
            onClick={() => setActiveTab('monitor')} 
            icon={<LayoutGrid size={20} />} 
            label="Monitor" 
          />
          <NavButton 
            active={activeTab === 'events'} 
            onClick={() => setActiveTab('events')} 
            icon={<Bell size={20} />} 
            label="Events" 
          />
          <NavButton 
            active={activeTab === 'settings'} 
            onClick={() => setActiveTab('settings')} 
            icon={<Settings size={20} />} 
            label="Config" 
          />
        </div>

        <div className="mt-auto flex flex-col items-center gap-6">
          <div className="group relative">
            <div className="w-10 h-10 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center overflow-hidden transition-all group-hover:border-emerald-500/50">
              {user?.user_metadata?.avatar_url ? (
                <img src={user.user_metadata.avatar_url} alt="User" referrerPolicy="no-referrer" />
              ) : (
                <span className="text-emerald-500 font-bold text-xs">
                  {(user?.user_metadata?.display_name || user?.email || '?').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="p-4 text-zinc-600 hover:text-red-500 transition-colors"
            title="Logout"
          >
            <LogOut size={20} />
          </button>
        </div>
      </nav>

      {/* Main Content */}
      <main className="pl-20 min-h-screen">
        {/* Top Header */}
        <header className="h-20 border-b border-[var(--border-primary)] flex items-center justify-between px-10 bg-[var(--bg-primary)]/40 backdrop-blur-xl sticky top-0 z-40">
          <div className="flex items-center gap-6">
            <div className="flex flex-col">
              <h1 className="text-xl font-bold tracking-[0.2em] text-[var(--text-primary)]">LUMINA <span className="text-emerald-500">SYSTEMS</span></h1>
              <span className="text-xs font-mono text-[var(--text-secondary)] uppercase tracking-widest">v2.4.0-stable</span>
            </div>
            <div className="h-8 w-px bg-[var(--border-primary)]" />
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500/5 border border-emerald-500/20 rounded-full">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-xs font-bold text-emerald-500 uppercase tracking-wider">System Optimal</span>
              </div>
              <div className="flex items-center gap-2 px-4 py-1.5 bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-full">
                <span className="text-xs font-mono text-[var(--text-secondary)] uppercase tracking-wider">{cameras.length} Active Feeds</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {/* Theme Toggle */}
            <button 
              onClick={() => setTheme(prev => prev === 'dark' ? 'light' : 'dark')}
              className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-emerald-500 transition-all"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <div className="relative group">
              <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] group-focus-within:text-emerald-500 transition-colors" />
              <input 
                type="text" 
                placeholder="SEARCH NODES..." 
                className="bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-xl py-3 pl-12 pr-6 text-xs font-mono focus:outline-none focus:border-emerald-500/50 transition-all w-80 placeholder:text-[var(--text-secondary)]/50 text-[var(--text-primary)]"
              />
            </div>
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="flex items-center gap-2 bg-[var(--text-primary)] text-[var(--bg-primary)] px-8 py-3 rounded-xl text-xs font-bold tracking-widest transition-all hover:bg-emerald-500 hover:text-white active:scale-95 shadow-2xl shadow-black/5"
            >
              <Plus size={16} />
              NEW CAMERA
            </button>
          </div>
        </header>

        <div className="p-10 grid grid-cols-12 gap-10">
          {dbError && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              className="col-span-full p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <AlertCircle className="text-red-500" size={18} />
                <span className="text-[10px] font-mono text-red-500 uppercase tracking-widest">{dbError}</span>
              </div>
              <button onClick={() => setDbError(null)} className="text-zinc-500 hover:text-white transition-colors">
                <X size={14} />
              </button>
            </motion.div>
          )}

          {/* Left Column: Camera Grid */}
          <section className={cn(
            "space-y-8 transition-all duration-500",
            activeTab === 'monitor' ? "col-span-9" : "col-span-12"
          )}>
            {activeTab === 'monitor' ? (
              <>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-1 h-4 bg-emerald-500 rounded-full" />
                    <h2 className="text-sm font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">Live Surveillance Grid</h2>
                  </div>
                  <div className="flex bg-[var(--bg-secondary)] rounded-xl p-1 border border-[var(--border-primary)]">
                    <button 
                      onClick={() => setViewMode('grid')}
                      className={cn("px-6 py-2 rounded-lg text-xs font-bold transition-all", viewMode === 'grid' ? "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-xl" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]")}
                    >
                      GRID
                    </button>
                    <button 
                      onClick={() => setViewMode('list')}
                      className={cn("px-6 py-2 rounded-lg text-xs font-bold transition-all", viewMode === 'list' ? "bg-[var(--text-primary)] text-[var(--bg-primary)] shadow-xl" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]")}
                    >
                      LIST
                    </button>
                  </div>
                </div>

                <div className={cn(
                  "grid gap-8",
                  viewMode === 'grid' ? "grid-cols-2" : "grid-cols-1"
                )}>
                  {cameras.map(camera => (
                    <div key={camera.id} className="tech-border rounded-2xl overflow-hidden group">
                      <CameraFeed 
                        camera={camera} 
                        onEvent={handleNewEvent}
                        isExpanded={expandedCameraId === camera.id}
                        onToggleExpand={() => setExpandedCameraId(prev => prev === camera.id ? null : camera.id)}
                        isFocused={focusedCameraId === camera.id}
                        onFocus={() => setFocusedCameraId(camera.id)}
                        onAnalysisUpdate={handleAnalysisUpdate}
                        onDelete={() => handleDeleteCamera(camera.id)}
                        onTogglePower={() => handleTogglePower(camera.id)}
                        onToggleFullscreen={() => setFullscreenCameraId(camera.id)}
                        viewMode={viewMode}
                      />
                    </div>
                  ))}
                  {cameras.length === 0 && (
                    <div className="col-span-full py-32 text-center border border-dashed border-white/5 rounded-3xl bg-zinc-900/20">
                      <CameraIcon size={48} className="mx-auto text-zinc-800 mb-6" />
                      <h3 className="text-lg font-bold text-zinc-400">No Cameras Connected</h3>
                      <p className="text-sm text-zinc-600 mt-2">Add your first camera node to start monitoring</p>
                      <button 
                        onClick={() => setIsAddModalOpen(true)}
                        className="mt-8 px-8 py-3 bg-zinc-900 border border-white/10 rounded-xl text-[10px] font-bold tracking-widest hover:bg-zinc-800 transition-all"
                      >
                        INITIALIZE NODE
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : activeTab === 'events' ? (
              <div className="max-w-5xl mx-auto space-y-12">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col gap-2">
                    <h2 className="text-3xl font-bold text-white uppercase tracking-[0.2em]">Event Archive</h2>
                    <span className="text-[10px] font-mono text-emerald-500 uppercase tracking-[0.4em]">Historical Surveillance Logs</span>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="px-6 py-3 bg-zinc-900/50 border border-white/5 rounded-2xl text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                      Total_Records: <span className="text-emerald-500">{events.length}</span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-6">
                  {events.length === 0 ? (
                    <div className="py-40 text-center space-y-8 bg-zinc-900/20 rounded-[3rem] border border-white/5 tech-border">
                      <div className="w-24 h-24 bg-zinc-900/50 rounded-full flex items-center justify-center mx-auto border border-white/5">
                        <History size={40} className="text-zinc-800" />
                      </div>
                      <div className="space-y-3">
                        <h3 className="text-xl font-bold text-white uppercase tracking-widest">Archive Empty</h3>
                        <p className="text-[10px] text-zinc-600 uppercase tracking-[0.3em] max-w-xs mx-auto">No motion events recorded in current cycle</p>
                      </div>
                    </div>
                  ) : (
                    events.map(event => (
                      <motion.div 
                        key={event.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="group glass-panel rounded-[2.5rem] p-8 flex gap-10 hover:border-emerald-500/30 transition-all border border-white/5 relative overflow-hidden tech-border"
                      >
                        <div className="w-64 aspect-video bg-black rounded-3xl overflow-hidden border border-white/10 relative group-hover:border-emerald-500/30 transition-all shadow-2xl">
                          <img src={event.thumbnail} className="w-full h-full object-cover opacity-70 group-hover:opacity-100 transition-opacity duration-500" alt="Event" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-6">
                            <button className="w-full py-3 bg-white text-black rounded-2xl text-[10px] font-bold uppercase tracking-[0.2em] hover:bg-emerald-500 transition-all active:scale-95 shadow-2xl">
                              Examine Frame
                            </button>
                          </div>
                          <div className="absolute top-4 left-4 px-3 py-1 bg-black/60 backdrop-blur-md border border-white/10 rounded-lg text-[8px] font-mono text-emerald-500 uppercase tracking-widest">
                            REC_00{event.id.slice(0, 4)}
                          </div>
                        </div>
                        
                        <div className="flex-1 flex flex-col justify-between py-2">
                          <div className="space-y-6">
                            <div className="flex justify-between items-start">
                              <div className="space-y-2">
                                <div className="flex items-center gap-3">
                                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_10px_rgba(16,185,129,0.5)]" />
                                  <span className="text-[10px] font-bold text-white uppercase tracking-[0.3em]">{event.type} DETECTED</span>
                                </div>
                                <p className="text-lg font-medium text-zinc-300 tracking-tight">{event.description}</p>
                              </div>
                              <div className="text-right space-y-1">
                                <p className="text-[10px] font-mono text-zinc-600 uppercase tracking-widest">{new Date(event.timestamp).toLocaleDateString()}</p>
                                <p className="text-sm font-mono text-emerald-500 font-bold">{new Date(event.timestamp).toLocaleTimeString()}</p>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-3 gap-6">
                              <div className="p-4 bg-zinc-900/30 border border-white/5 rounded-2xl space-y-1">
                                <span className="text-[8px] font-mono text-zinc-600 uppercase tracking-widest">Node_ID</span>
                                <p className="text-[10px] font-bold text-zinc-400 uppercase truncate">
                                  {cameras.find(c => c.id === event.cameraId)?.name || 'UNKNOWN_NODE'}
                                </p>
                              </div>
                              <div className="p-4 bg-zinc-900/30 border border-white/5 rounded-2xl space-y-1">
                                <span className="text-[8px] font-mono text-zinc-600 uppercase tracking-widest">Confidence</span>
                                <p className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">94.2%</p>
                              </div>
                              <div className="p-4 bg-zinc-900/30 border border-white/5 rounded-2xl space-y-1">
                                <span className="text-[8px] font-mono text-zinc-600 uppercase tracking-widest">Protocol</span>
                                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">AI_VISION_v4</p>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="max-w-5xl mx-auto space-y-12">
                <div className="flex flex-col gap-2">
                  <h2 className="text-3xl font-bold text-white uppercase tracking-[0.2em]">System Config</h2>
                  <span className="text-[10px] font-mono text-emerald-500 uppercase tracking-[0.4em]">Infrastructure Parameters</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                  <div className="space-y-8">
                    <div className="glass-panel rounded-[2.5rem] p-10 border border-white/5 space-y-8 tech-border">
                      <div className="flex items-center gap-6">
                        <div className="w-14 h-14 bg-zinc-900 rounded-[1.25rem] flex items-center justify-center border border-white/5 shadow-2xl">
                          <Monitor className="text-emerald-500" size={28} />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em]">Hardware Integration</h3>
                          <p className="text-[9px] text-zinc-600 uppercase tracking-widest mt-1">RTSP / ONVIF Protocol</p>
                        </div>
                      </div>
                      
                      <div className="space-y-6 text-[11px] leading-relaxed text-zinc-500 font-medium">
                        <p>To integrate physical CCTV hardware with Lumina Systems:</p>
                        <div className="space-y-4">
                          <div className="flex gap-4 p-4 bg-black/20 rounded-2xl border border-white/5">
                            <span className="text-emerald-500 font-mono text-xs">01</span>
                            <p><span className="text-zinc-300 font-bold uppercase tracking-widest text-[9px] block mb-1">RTSP Proxy</span> Use <code className="bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 text-emerald-500 font-mono">go2rtc</code> to convert RTSP to WebRTC.</p>
                          </div>
                          <div className="flex gap-4 p-4 bg-black/20 rounded-2xl border border-white/5">
                            <span className="text-emerald-500 font-mono text-xs">02</span>
                            <p><span className="text-zinc-300 font-bold uppercase tracking-widest text-[9px] block mb-1">Network Layer</span> Ensure nodes are reachable via static IP or encrypted VPN tunnel.</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="glass-panel rounded-[2.5rem] p-10 border border-white/5 space-y-8 tech-border">
                      <div className="flex items-center gap-6">
                        <div className="w-14 h-14 bg-zinc-900 rounded-[1.25rem] flex items-center justify-center border border-white/5 shadow-2xl">
                          <Shield size={28} className="text-emerald-500" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em]">Access Protocol</h3>
                          <p className="text-[9px] text-zinc-600 uppercase tracking-widest mt-1">Session Management</p>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div className="p-6 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl">
                          <p className="text-[10px] text-emerald-500/70 leading-relaxed font-mono uppercase tracking-widest">
                            Active_Operator: {user?.email}
                          </p>
                        </div>
                        <button 
                          onClick={handleLogout}
                          className="w-full py-5 bg-white text-black font-bold rounded-2xl text-[10px] uppercase tracking-[0.3em] hover:bg-red-500 hover:text-white transition-all active:scale-95 shadow-2xl shadow-white/5"
                        >
                          Terminate Session
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-8">
                    <div className="glass-panel rounded-[2.5rem] p-10 border border-white/5 space-y-8 tech-border">
                      <div className="flex items-center justify-between">
                        <div className="space-y-2">
                          <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em]">AI Sensitivity</h3>
                          <p className="text-[9px] text-zinc-600 uppercase tracking-widest">Motion Detection Threshold</p>
                        </div>
                        <span className="text-2xl font-mono text-emerald-500 font-bold">84%</span>
                      </div>
                      <div className="relative h-2 bg-zinc-900 rounded-full overflow-hidden border border-white/5">
                        <div className="absolute inset-y-0 left-0 bg-emerald-500 w-[84%] shadow-[0_0_15px_rgba(16,185,129,0.5)]" />
                      </div>
                      <div className="flex justify-between text-[9px] font-mono text-zinc-700 uppercase tracking-[0.2em] font-bold">
                        <span>Low_Precision</span>
                        <span>High_Precision</span>
                      </div>
                    </div>

                    <div className="glass-panel rounded-[2.5rem] p-10 border border-white/5 space-y-8 tech-border">
                      <div className="flex items-center justify-between">
                        <div className="space-y-2">
                          <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em]">Data Retention</h3>
                          <p className="text-[9px] text-zinc-600 uppercase tracking-widest">Event Storage Duration</p>
                        </div>
                        <span className="text-2xl font-mono text-emerald-500 font-bold">30D</span>
                      </div>
                      <div className="grid grid-cols-4 gap-3">
                        {['7D', '14D', '30D', '90D'].map(d => (
                          <button key={d} className={cn(
                            "py-3 rounded-xl text-[10px] font-bold border transition-all uppercase tracking-widest",
                            d === '30D' ? "bg-white text-black border-white shadow-2xl shadow-white/10" : "bg-zinc-900/50 text-zinc-600 border-white/5 hover:border-white/20"
                          )}>
                            {d}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="glass-panel rounded-[2.5rem] p-10 border border-white/5 space-y-8 tech-border">
                      <div className="flex items-center gap-6">
                        <div className="w-14 h-14 bg-zinc-900 rounded-[1.25rem] flex items-center justify-center border border-white/5 shadow-2xl">
                          <Activity size={28} className="text-emerald-500" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white uppercase tracking-[0.2em]">System Health</h3>
                          <p className="text-[9px] text-zinc-600 uppercase tracking-widest mt-1">Real-time Diagnostics</p>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <div className="flex justify-between items-center text-[10px] font-mono">
                          <span className="text-zinc-600 uppercase tracking-widest">Latency</span>
                          <span className="text-emerald-500 font-bold">12ms</span>
                        </div>
                        <div className="flex justify-between items-center text-[10px] font-mono">
                          <span className="text-zinc-600 uppercase tracking-widest">Uptime</span>
                          <span className="text-emerald-500 font-bold">99.98%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Right Column: Sidebar Panels */}
          {activeTab === 'monitor' && (
            <aside className="col-span-3 space-y-10">
              {/* Active Analysis */}
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <div className="w-1 h-3 bg-emerald-500 rounded-full" />
                  <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
                    {focusedCameraId ? cameras.find(c => c.id === focusedCameraId)?.name : 'Global'} Metrics
                  </h3>
                </div>
                <div className="tech-border rounded-2xl overflow-hidden bg-zinc-900/20">
                  <AnalyticsPanel analysis={activeAnalysis} />
                </div>
              </div>

              {/* Recent Events */}
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-1 h-3 bg-emerald-500 rounded-full" />
                    <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">Activity Log</h3>
                  </div>
                  <button className="text-[10px] font-bold text-emerald-500 hover:text-emerald-400 uppercase tracking-widest transition-colors">History</button>
                </div>
                
                <div className="space-y-4">
                  <AnimatePresence initial={false}>
                    {events.length === 0 ? (
                      <div className="py-12 text-center border border-dashed border-white/5 rounded-2xl bg-zinc-900/10">
                        <p className="text-[10px] font-mono text-zinc-700 uppercase tracking-widest">No activity detected</p>
                      </div>
                    ) : (
                      events.slice(0, 6).map(event => (
                        <motion.div 
                          key={event.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="group bg-zinc-900/30 border border-white/5 rounded-2xl p-4 flex gap-4 hover:border-emerald-500/30 transition-all cursor-pointer relative overflow-hidden"
                        >
                          <div className="w-20 h-14 bg-black rounded-lg overflow-hidden flex-shrink-0 border border-white/5">
                            <img src={event.thumbnail} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" alt="Event" />
                          </div>
                          <div className="flex-1 min-w-0 py-1">
                            <div className="flex justify-between items-start">
                              <span className="text-[10px] font-mono text-emerald-500 uppercase tracking-widest">Motion</span>
                              <span className="text-[10px] font-mono text-[var(--text-secondary)]">{new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                            </div>
                            <p className="text-xs text-[var(--text-secondary)] truncate mt-1.5 font-medium">{event.description}</p>
                          </div>
                          <div className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <ChevronRight size={14} className="text-emerald-500" />
                          </div>
                        </motion.div>
                      ))
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* System Load */}
              <div className="p-8 bg-[var(--bg-secondary)]/40 border border-[var(--border-primary)] rounded-3xl space-y-6 tech-border">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-emerald-500 rounded-xl flex items-center justify-center shadow-2xl shadow-emerald-500/20">
                    <Zap size={20} className="text-black" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">Neural Processing</h4>
                    <p className="text-xs text-[var(--text-secondary)] uppercase tracking-widest mt-0.5">Active Load: 74%</p>
                  </div>
                </div>
                <div className="w-full bg-[var(--border-primary)] h-1.5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: '74%' }}
                    className="bg-emerald-500 h-full shadow-[0_0_10px_rgba(16,185,129,0.5)]" 
                  />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-[var(--text-secondary)] uppercase tracking-widest">
                  <span>CPU: 42%</span>
                  <span>GPU: 88%</span>
                </div>
              </div>
            </aside>
          )}
        </div>
      </main>

      <AddCameraModal 
        isOpen={isAddModalOpen} 
        onClose={() => setIsAddModalOpen(false)} 
        onAdd={handleAddCamera} 
      />

      {/* Fullscreen Camera Overlay */}
      <AnimatePresence>
        {fullscreenCameraId && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black flex items-center justify-center"
          >
            <div className="absolute top-6 right-6 z-[110] flex gap-4">
              <button 
                onClick={() => setFullscreenCameraId(null)}
                className="p-4 bg-white/10 hover:bg-white/20 backdrop-blur-xl border border-white/10 rounded-2xl text-white transition-all group"
              >
                <X size={24} className="group-hover:rotate-90 transition-transform duration-300" />
              </button>
            </div>
            <div className="w-full h-full p-4">
              {cameras.find(c => c.id === fullscreenCameraId) && (
                <CameraFeed 
                  camera={cameras.find(c => c.id === fullscreenCameraId)!} 
                  onEvent={handleNewEvent}
                  isExpanded={true}
                  isFocused={true}
                  onToggleFullscreen={() => setFullscreenCameraId(null)}
                  onTogglePower={() => handleTogglePower(fullscreenCameraId)}
                  viewMode="grid"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function NavButton({ active, icon, label, onClick }: { active: boolean, icon: React.ReactNode, label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "group relative flex flex-col items-center gap-2 p-4 transition-all rounded-2xl",
        active ? "text-emerald-500 bg-emerald-500/5" : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--text-primary)]/5"
      )}
    >
      {active && (
        <motion.div 
          layoutId="nav-active"
          className="absolute inset-0 border border-emerald-500/20 rounded-2xl"
        />
      )}
      <div className={cn("transition-transform duration-300", active && "scale-110")}>
        {icon}
      </div>
      <span className="text-[10px] font-bold uppercase tracking-[0.2em]">{label}</span>
    </button>
  );
}
