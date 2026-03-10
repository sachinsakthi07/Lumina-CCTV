import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { FrameAnalysis } from '../types';

interface AnalyticsPanelProps {
  analysis: FrameAnalysis | null;
}

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({ analysis }) => {
  if (!analysis) return null;

  return (
    <div className="p-6 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h3 className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-[0.2em]">Signal Analysis</h3>
          <span className="text-[10px] font-mono text-emerald-500/50 uppercase tracking-widest">Real-time telemetry</span>
        </div>
        <div className="flex gap-6">
          <div className="text-right">
            <div className="text-2xl font-mono text-[var(--text-primary)] tracking-tighter">{Math.round(analysis.brightness)}</div>
            <div className="text-[10px] text-[var(--text-secondary)] uppercase tracking-widest">Brightness</div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-mono text-[var(--text-primary)] tracking-tighter">{Math.round(analysis.contrast)}</div>
            <div className="text-[10px] text-[var(--text-secondary)] uppercase tracking-widest">Contrast</div>
          </div>
        </div>
      </div>

      <div className="h-40 w-full relative">
        <div className="absolute inset-0 bg-emerald-500/5 rounded-xl border border-emerald-500/10" />
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={analysis.histogram.filter((_, i) => i % 4 === 0)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="var(--border-primary)" vertical={false} />
            <XAxis dataKey="bin" hide />
            <YAxis hide />
            <Tooltip 
              contentStyle={{ backgroundColor: 'var(--bg-primary)', border: '1px solid rgba(16,185,129,0.2)', fontSize: '10px', borderRadius: '12px' }}
              itemStyle={{ color: '#10b981' }}
              cursor={{ stroke: '#10b981', strokeWidth: 1 }}
            />
            <Area 
              type="monotone" 
              dataKey="value" 
              stroke="#10b981" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#colorValue)" 
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div className="p-4 bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-primary)] group hover:border-emerald-500/30 transition-all">
          <div className="text-[10px] text-[var(--text-secondary)] uppercase tracking-widest mb-2">Environment</div>
          <div className="text-sm font-bold text-emerald-500 uppercase tracking-widest">{analysis.classification}</div>
        </div>
        <div className="p-4 bg-[var(--bg-secondary)] rounded-2xl border border-[var(--border-primary)] group hover:border-emerald-500/30 transition-all">
          <div className="text-[10px] text-[var(--text-secondary)] uppercase tracking-widest mb-2">Signal Noise</div>
          <div className="text-sm font-bold text-[var(--text-primary)] uppercase tracking-widest">MINIMAL</div>
        </div>
      </div>
    </div>
  );
};
