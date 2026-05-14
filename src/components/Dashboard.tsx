import { Users, Play, Clock, Globe, TrendingUp, Activity, Eye, BookOpen } from 'lucide-react';
import type { Profile, Site, ReadHistory } from '../types';

interface DashboardProps {
  profiles: Profile[];
  sites: Site[];
  readHistory: ReadHistory[];
  setActiveTab: (tab: string) => void;
}

export default function Dashboard({ profiles, sites, readHistory, setActiveTab }: DashboardProps) {
  const running = profiles.filter(p => p.status === 'running').length;
  const starting = profiles.filter(p => p.status === 'starting').length;
  const activeSites = sites.filter(s => s.status === 'active').length;
  const totalArticles = sites.reduce((sum, s) => sum + s.enabledArticles, 0);
  const totalReads = readHistory.length;
  const totalDwellTime = readHistory.reduce((sum, r) => sum + r.dwellTime, 0);
  const todayReads = readHistory.filter(r => Date.now() - r.readAt < 86400000);
  const adImpressions = Math.floor(totalReads * 0.6);

  const stats = [
    { label: 'Total Profiles', value: profiles.length, icon: Users, color: 'blue', sub: `${running} running`, subColor: 'text-green-400' },
    { label: 'Running Now', value: running + starting, icon: Play, color: 'green', sub: starting > 0 ? `${starting} starting...` : 'All stable', subColor: 'text-yellow-400' },
    { label: 'Active Sites', value: activeSites, icon: Globe, color: 'emerald', sub: `${sites.length} total sites`, subColor: 'text-gray-400' },
    { label: 'Total Articles', value: totalArticles, icon: BookOpen, color: 'purple', sub: `${sites.reduce((s, si) => s + si.totalArticles, 0)} in pool`, subColor: 'text-purple-300' },
    { label: 'Total Reads', value: totalReads, icon: Eye, color: 'yellow', sub: `${todayReads.length} today`, subColor: 'text-yellow-300' },
    { label: 'Dwell Time', value: `${Math.floor(totalDwellTime / 60)}m`, icon: Clock, color: 'red', sub: `${adImpressions} ad impressions`, subColor: 'text-red-300' },
  ];

  const colorMap: Record<string, string> = {
    blue: 'from-blue-500/20 to-blue-600/10 border-blue-500/30 text-blue-400',
    green: 'from-green-500/20 to-green-600/10 border-green-500/30 text-green-400',
    emerald: 'from-emerald-500/20 to-emerald-600/10 border-emerald-500/30 text-emerald-400',
    purple: 'from-purple-500/20 to-purple-600/10 border-purple-500/30 text-purple-400',
    yellow: 'from-yellow-500/20 to-yellow-600/10 border-yellow-500/30 text-yellow-400',
    red: 'from-red-500/20 to-red-600/10 border-red-500/30 text-red-400',
  };

  // Traffic sources
  const trafficSources = {
    google: readHistory.filter(r => r.trafficSource === 'google').length,
    direct: readHistory.filter(r => r.trafficSource === 'direct').length,
    internal: readHistory.filter(r => r.trafficSource === 'internal').length,
    backlink: readHistory.filter(r => r.trafficSource === 'backlink').length,
  };

  const activeProfiles = profiles.filter(p => p.status === 'running' || p.status === 'starting');

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-500 text-sm mt-1">Real-time overview of your Sites automation</p>
        </div>
        <div className="flex items-center gap-2 bg-gray-800 border border-gray-700 rounded-xl px-4 py-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-gray-300 text-sm font-medium">Live Monitoring</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-3 gap-4">
        {stats.map(({ label, value, icon: Icon, color, sub, subColor }) => (
          <div key={label} className={`bg-gradient-to-br ${colorMap[color]} border rounded-2xl p-5`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-gray-400 text-xs font-medium uppercase tracking-wider">{label}</p>
                <p className="text-3xl font-bold text-white mt-1">{value}</p>
                <p className={`text-xs mt-1 ${subColor}`}>{sub}</p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-current/10 flex items-center justify-center">
                <Icon size={20} className="opacity-80" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Active Profiles */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold flex items-center gap-2">
              <Activity size={16} className="text-green-400" />
              Active Profiles
            </h2>
            <button onClick={() => setActiveTab('profiles')} className="text-xs text-gray-500 hover:text-gray-300 transition-colors">View All →</button>
          </div>
          {activeProfiles.length === 0 ? (
            <div className="text-center py-8">
              <Users size={32} className="text-gray-700 mx-auto mb-2" />
              <p className="text-gray-600 text-sm">No active profiles</p>
              <button onClick={() => setActiveTab('profiles')} className="mt-3 text-xs text-green-400 hover:text-green-300 border border-green-600/30 px-3 py-1.5 rounded-lg transition-colors">
                View Profiles
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {activeProfiles.slice(0, 6).map(p => (
                <div key={p.id} className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-3 py-2.5">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${p.status === 'running' ? 'bg-green-500 animate-pulse' : 'bg-yellow-500 animate-pulse'}`} />
                  <div className="flex-1 min-w-0">
                    <span className="text-white text-xs font-medium truncate block">{p.name}</span>
                    <span className="text-gray-500 text-xs">{p.currentAction}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Traffic Sources */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-semibold flex items-center gap-2">
              <TrendingUp size={16} className="text-blue-400" />
              Traffic Sources
            </h2>
            <button onClick={() => setActiveTab('analytics')} className="text-xs text-gray-500 hover:text-gray-300 transition-colors">View All →</button>
          </div>
          <div className="space-y-3">
            {[
              { label: 'Google Search', value: trafficSources.google, color: 'bg-blue-500', icon: '🔍' },
              { label: 'Direct URL', value: trafficSources.direct, color: 'bg-green-500', icon: '🔗' },
              { label: 'Internal Link', value: trafficSources.internal, color: 'bg-purple-500', icon: '📄' },
              { label: 'Backlink', value: trafficSources.backlink, color: 'bg-orange-500', icon: '🔗' },
            ].map(({ label, value, color, icon }) => (
              <div key={label} className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-3 py-2.5">
                <span className="text-sm">{icon}</span>
                <span className="text-gray-300 text-xs flex-1">{label}</span>
                <span className="text-white text-xs font-bold">{value}</span>
                <div className="w-20 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                  <div className={`h-full ${color} rounded-full`} style={{ width: `${totalReads > 0 ? (value / totalReads) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tech Stack Status */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
          <TrendingUp size={16} className="text-blue-400" />
          Tech Stack Status
        </h2>
        <div className="grid grid-cols-5 gap-3">
          {[
            { name: 'Playwright CDP', status: 'Active', color: 'green', desc: 'Browser Control' },
            { name: 'MoreLogin API', status: 'Connected', color: 'green', desc: 'localhost:40000' },
            { name: 'Smartproxy', status: 'Active', color: 'green', desc: 'Residential Proxy' },
            { name: 'Sites Backend', status: 'Running', color: 'green', desc: 'localhost:3200' },
            { name: 'RSS/Sitemap', status: 'Ready', color: 'blue', desc: 'Article Fetcher' },
          ].map(({ name, status, color, desc }) => (
            <div key={name} className="bg-gray-800/60 rounded-xl p-3 text-center">
              <div className={`w-2.5 h-2.5 rounded-full mx-auto mb-2 ${color === 'green' ? 'bg-green-500' : 'bg-blue-500'} animate-pulse`} />
              <div className="text-white text-xs font-semibold">{name}</div>
              <div className={`text-xs mt-1 ${color === 'green' ? 'text-green-400' : 'text-blue-400'}`}>{status}</div>
              <div className="text-gray-600 text-xs mt-1">{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Reads */}
      {readHistory.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h2 className="text-white font-semibold mb-4 flex items-center gap-2">
            <BookOpen size={16} className="text-emerald-400" />
            Recent Reads
          </h2>
          <div className="space-y-2">
            {readHistory.slice(0, 8).map(r => (
              <div key={r.id} className="flex items-center gap-3 bg-gray-800/50 rounded-xl px-3 py-2.5">
                <div className="w-2 h-2 rounded-full bg-green-500 flex-shrink-0" />
                <span className="text-white text-xs font-medium flex-1 truncate">{r.articleTitle}</span>
                <span className="text-gray-500 text-xs">{r.dwellTime}s</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-400 capitalize">{r.trafficSource}</span>
                <span className="text-gray-600 text-xs">{new Date(r.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
