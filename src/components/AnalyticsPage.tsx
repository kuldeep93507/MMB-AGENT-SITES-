import { useState, useEffect } from 'react';
import { TrendingUp, Eye, Clock, Users, Globe, BarChart3, Activity } from 'lucide-react';
import type { Profile, Site, ReadHistory } from '../types';

interface AnalyticsPageProps {
  profiles: Profile[];
  sites: Site[];
  readHistory: ReadHistory[];
}

export default function AnalyticsPage({ profiles, sites, readHistory }: AnalyticsPageProps) {
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('7d');
  const [liveData, setLiveData] = useState<any>(null);

  // Poll real analytics from backend every 5 seconds
  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await fetch('/backend-api/api/analytics');
        if (res.ok) setLiveData(await res.json());
      } catch {}
    };
    fetchAnalytics();
    const interval = setInterval(fetchAnalytics, 5000);
    return () => clearInterval(interval);
  }, []);

  // Filter by time range
  const now = Date.now();
  const rangeMs = timeRange === '7d' ? 7 * 86400000 : timeRange === '30d' ? 30 * 86400000 : Infinity;
  const filtered = readHistory.filter(r => now - r.readAt < rangeMs);

  // Stats
  const totalReads = liveData?.totalReads ?? filtered.length;
  const totalDwellTime = liveData?.totalDwellTime ?? filtered.reduce((s, r) => s + r.dwellTime, 0);
  const totalSessions = liveData?.totalSessions ?? Math.ceil(filtered.length / 5);
  const adImpressions = liveData?.adImpressions ?? Math.floor(filtered.length * 0.6);
  const avgDwell = totalReads > 0 ? Math.round(totalDwellTime / totalReads) : 0;

  // Traffic sources
  const sources = {
    google: filtered.filter(r => r.trafficSource === 'google').length,
    direct: filtered.filter(r => r.trafficSource === 'direct').length,
    internal: filtered.filter(r => r.trafficSource === 'internal').length,
    backlink: filtered.filter(r => r.trafficSource === 'backlink').length,
  };
  const totalSourced = sources.google + sources.direct + sources.internal + sources.backlink;

  // Per-profile stats
  const perProfile = profiles.map(p => {
    const pLive = liveData?.perProfile?.[p.id];
    const pHistory = filtered.filter(r => r.profileId === p.id);
    return {
      id: p.id,
      name: p.name,
      os: p.os,
      status: p.status,
      reads: pLive?.reads ?? pHistory.length,
      dwellTime: pLive?.dwellTime ?? pHistory.reduce((s, r) => s + r.dwellTime, 0),
      comments: pLive?.comments ?? 0,
    };
  }).sort((a, b) => b.reads - a.reads);

  // Per-site stats
  const perSite = sites.map(s => {
    const sHistory = filtered.filter(r => r.siteId === s.id);
    return {
      id: s.id,
      name: s.name,
      reads: sHistory.length,
      dwellTime: sHistory.reduce((sum, r) => sum + r.dwellTime, 0),
      articles: s.enabledArticles,
    };
  }).sort((a, b) => b.reads - a.reads);

  // Today stats
  const todayHistory = readHistory.filter(r => now - r.readAt < 86400000);
  const todayReads = todayHistory.length;
  const todayDwell = todayHistory.reduce((s, r) => s + r.dwellTime, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-800 bg-gray-950/50 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Analytics</h1>
            <p className="text-gray-500 text-sm mt-0.5">Read time stats & traffic performance</p>
          </div>
          <div className="flex gap-2">
            {(['7d', '30d', 'all'] as const).map(r => (
              <button key={r} onClick={() => setTimeRange(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${timeRange === r ? 'bg-green-600 text-white' : 'bg-gray-800 text-gray-400 hover:text-white'}`}>
                {r === '7d' ? '7 Days' : r === '30d' ? '30 Days' : 'All Time'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total Reads', value: totalReads, icon: Eye, color: 'text-green-400', bg: 'border-green-700/30 bg-green-900/10' },
            { label: 'Today Reads', value: todayReads, icon: TrendingUp, color: 'text-emerald-400', bg: 'border-emerald-700/30 bg-emerald-900/10' },
            { label: 'Total Dwell', value: `${Math.round(totalDwellTime / 60)}m`, icon: Clock, color: 'text-blue-400', bg: 'border-blue-700/30 bg-blue-900/10' },
            { label: 'Avg Dwell', value: `${avgDwell}s`, icon: Clock, color: 'text-cyan-400', bg: 'border-cyan-700/30 bg-cyan-900/10' },
            { label: 'Sessions', value: totalSessions, icon: Users, color: 'text-purple-400', bg: 'border-purple-700/30 bg-purple-900/10' },
            { label: 'Ad Impressions', value: adImpressions, icon: Eye, color: 'text-orange-400', bg: 'border-orange-700/30 bg-orange-900/10' },
          ].map(s => (
            <div key={s.label} className={`border rounded-2xl p-4 ${s.bg}`}>
              <s.icon size={18} className={`${s.color} mb-2`} />
              <div className={`text-2xl font-bold ${s.color}`}>{s.value}</div>
              <div className="text-gray-500 text-xs mt-1">{s.label}</div>
              {liveData && <div className="text-xs text-green-500 mt-1 animate-pulse">● Live</div>}
            </div>
          ))}
        </div>

        {/* Traffic Sources */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <BarChart3 size={16} className="text-blue-400" /> Traffic Sources
          </h2>
          <div className="grid grid-cols-4 gap-4">
            {[
              { label: 'Google Search', value: sources.google, color: 'bg-blue-500', textColor: 'text-blue-400' },
              { label: 'Direct URL', value: sources.direct, color: 'bg-green-500', textColor: 'text-green-400' },
              { label: 'Internal Link', value: sources.internal, color: 'bg-purple-500', textColor: 'text-purple-400' },
              { label: 'Backlink', value: sources.backlink, color: 'bg-orange-500', textColor: 'text-orange-400' },
            ].map(({ label, value, color, textColor }) => {
              const pct = totalSourced > 0 ? Math.round((value / totalSourced) * 100) : 0;
              return (
                <div key={label} className="text-center">
                  <div className={`text-2xl font-bold ${textColor}`}>{value}</div>
                  <div className="text-gray-500 text-xs mt-1">{label}</div>
                  <div className="w-full h-2 bg-gray-800 rounded-full mt-2 overflow-hidden">
                    <div className={`h-full ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="text-gray-500 text-xs mt-1">{pct}%</div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Per-Profile Performance */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <Users size={16} className="text-blue-400" /> Per-Profile Performance
            {liveData && <span className="text-xs text-green-400 animate-pulse">● Live</span>}
          </h2>
          {perProfile.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-4">No profiles yet</p>
          ) : (
            <div className="space-y-2">
              {perProfile.slice(0, 15).map(p => (
                <div key={p.id} className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-4 py-2.5">
                  <div className={`w-2 h-2 rounded-full ${p.status === 'running' ? 'bg-green-500 animate-pulse' : 'bg-gray-600'}`} />
                  <span className="text-white text-sm font-medium flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-gray-500">{p.os}</span>
                  <span className="text-green-400 text-xs font-bold">{p.reads} reads</span>
                  <span className="text-blue-400 text-xs">{Math.round(p.dwellTime / 60)}m</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Per-Site Performance */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <Globe size={16} className="text-emerald-400" /> Per-Site Performance
          </h2>
          {perSite.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-4">No sites yet</p>
          ) : (
            <div className="space-y-2">
              {perSite.map(s => (
                <div key={s.id} className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-4 py-2.5">
                  <Globe size={14} className="text-emerald-400" />
                  <span className="text-white text-sm font-medium flex-1 truncate">{s.name}</span>
                  <span className="text-xs text-gray-500">{s.articles} articles</span>
                  <span className="text-emerald-400 text-xs font-bold">{s.reads} reads</span>
                  <span className="text-blue-400 text-xs">{Math.round(s.dwellTime / 60)}m</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Activity */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <Activity size={16} className="text-cyan-400" /> Today's Activity
          </h2>
          <div className="grid grid-cols-4 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-green-400">{todayReads}</div>
              <div className="text-gray-500 text-xs">Articles Read</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-blue-400">{Math.round(todayDwell / 60)}m</div>
              <div className="text-gray-500 text-xs">Dwell Time</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-purple-400">{profiles.filter(p => p.status === 'running').length}</div>
              <div className="text-gray-500 text-xs">Active Profiles</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-orange-400">{Math.floor(todayReads * 0.6)}</div>
              <div className="text-gray-500 text-xs">Ad Impressions</div>
            </div>
          </div>
        </div>

        {/* Daily Rate Limits */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <TrendingUp size={16} className="text-yellow-400" /> Daily Rate Limits
          </h2>
          <p className="text-xs text-gray-500 mb-4">Per-profile daily read caps to keep traffic natural</p>
          <div className="space-y-2">
            {profiles.slice(0, 10).map(p => {
              const pReads = todayHistory.filter(r => r.profileId === p.id).length;
              const cap = 20; // default daily cap
              const pct = Math.min(100, Math.round((pReads / cap) * 100));
              return (
                <div key={p.id} className="bg-gray-800/50 rounded-xl px-4 py-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-white text-xs font-medium">{p.name}</span>
                    <span className={`text-xs font-bold ${pct >= 100 ? 'text-red-400' : pct > 70 ? 'text-yellow-400' : 'text-green-400'}`}>
                      {pReads}/{cap} reads
                    </span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${pct >= 100 ? 'bg-red-500' : pct > 70 ? 'bg-yellow-500' : 'bg-green-500'}`}
                      style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Reads */}
        {filtered.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <h2 className="text-white font-semibold mb-4">Recent Reads</h2>
            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {filtered.slice(0, 20).map(r => (
                <div key={r.id} className="flex items-center gap-3 text-xs py-1.5 px-2 rounded-lg hover:bg-gray-800/50">
                  <span className="text-gray-500 w-16 flex-shrink-0">
                    {new Date(r.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-gray-300 flex-1 truncate">{r.articleTitle}</span>
                  <span className="text-blue-400 flex-shrink-0">{r.dwellTime}s</span>
                  <span className="text-emerald-400 capitalize flex-shrink-0">{r.trafficSource}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
