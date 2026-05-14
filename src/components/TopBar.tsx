import { Bell, Wifi, Clock } from 'lucide-react';
import { useState, useEffect } from 'react';
import type { Profile, LogEntry } from '../types';

interface TopBarProps {
  profiles: Profile[];
  logs: LogEntry[];
  activeTab: string;
}

export default function TopBar({ profiles, logs, activeTab }: TopBarProps) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const running = profiles.filter(p => p.status === 'running').length;
  const recentErrors = logs.filter(l => l.level === 'error' && Date.now() - l.timestamp < 3600000).length;

  const tabLabels: Record<string, string> = {
    dashboard: 'Dashboard',
    profiles: 'Profiles',
    sites: 'Sites',
    'article-shuffle': 'Article Shuffle',
    backlinks: 'Backlinks',
    scheduler: 'Scheduler',
    manual: 'Manual Control',
    analytics: 'Analytics',
    comments: 'Comment Templates',
    'profile-settings': 'Profile Settings',
    'rate-limits': 'Rate Limits',
    logs: 'Activity Logs',
    settings: 'Settings',
  };

  return (
    <header className="h-14 border-b border-gray-800 bg-gray-950/80 backdrop-blur-sm flex items-center justify-between px-6">
      <div className="flex items-center gap-3">
        <h1 className="text-white font-semibold text-lg">{tabLabels[activeTab] || 'Dashboard'}</h1>
        {running > 0 && (
          <span className="text-xs bg-green-600/20 text-green-400 border border-green-600/30 px-2 py-0.5 rounded-full">
            {running} reading
          </span>
        )}
      </div>
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-gray-500 text-xs">
          <Clock size={12} />
          <span>{time.toLocaleTimeString()}</span>
        </div>
        <div className="flex items-center gap-2 text-gray-500 text-xs">
          <Wifi size={12} className="text-green-500" />
          <span>Online</span>
        </div>
        <div className="relative">
          <Bell size={16} className="text-gray-500 hover:text-gray-300 cursor-pointer" />
          {recentErrors > 0 && (
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-red-500 rounded-full text-[9px] text-white flex items-center justify-center">
              {recentErrors}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
