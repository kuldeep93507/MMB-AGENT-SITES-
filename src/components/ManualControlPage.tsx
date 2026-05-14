import { useState, useCallback, useEffect } from 'react';
import { CheckSquare, Square, Play, StopCircle, Search, Monitor, Smartphone, Apple, Globe, ArrowDown, ArrowUp, ExternalLink } from 'lucide-react';
import type { Profile } from '../types';

type Platform = 'windows' | 'macos' | 'android';

interface ProfileState {
  profileId: string;
  status: 'idle' | 'active' | 'reading';
  scrollPosition: number;
  currentArticle: string;
  readProgress: number;
  keepAlive: boolean;
  platform: Platform;
}

interface ManualControlPageProps {
  profiles: Profile[];
}

function detectPlatform(os: string): Platform {
  const lower = os.toLowerCase();
  if (lower.includes('android')) return 'android';
  if (lower.includes('mac') || lower.includes('ios')) return 'macos';
  return 'windows';
}

function getPlatformIcon(platform: Platform) {
  switch (platform) {
    case 'windows': return <Monitor size={12} className="text-blue-400" />;
    case 'macos': return <Apple size={12} className="text-gray-300" />;
    case 'android': return <Smartphone size={12} className="text-green-400" />;
  }
}

export default function ManualControlPage({ profiles }: ManualControlPageProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [profileStates, setProfileStates] = useState<Record<string, ProfileState>>({});
  const [urlInput, setUrlInput] = useState('');

  // Sync profileStates when profiles load/change from MoreLogin API
  useEffect(() => {
    if (profiles.length === 0) return;
    setProfileStates(prev => {
      const states: Record<string, ProfileState> = { ...prev };
      profiles.forEach(p => {
        if (!states[p.id]) {
          states[p.id] = {
            profileId: p.id,
            status: p.status === 'running' ? 'active' : 'idle',
            scrollPosition: 0,
            currentArticle: '',
            readProgress: 0,
            keepAlive: true,
            platform: detectPlatform(p.os),
          };
        } else {
          // Update status from live profile data
          states[p.id] = { ...states[p.id], status: p.status === 'running' ? 'active' : 'idle' };
        }
      });
      return states;
    });
  }, [profiles]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const selectAll = () => setSelectedIds(profiles.map(p => p.id));
  const deselectAll = () => setSelectedIds([]);

  // Batch command — sends to backend for all selected profiles
  const sendBatchCommand = useCallback(async (command: string, params?: any) => {
    if (selectedIds.length === 0) return;
    try {
      await fetch('/backend-api/api/manual/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileIds: selectedIds, command, params }),
      });
    } catch { /* backend might not be running */ }

    // UI feedback
    if (command === 'scrollDown') {
      setProfileStates(prev => {
        const updated = { ...prev };
        selectedIds.forEach(id => {
          if (updated[id]) updated[id] = { ...updated[id], scrollPosition: Math.min(100, updated[id].scrollPosition + Math.random() * 15 + 5) };
        });
        return updated;
      });
    }
    if (command === 'scrollUp') {
      setProfileStates(prev => {
        const updated = { ...prev };
        selectedIds.forEach(id => {
          if (updated[id]) updated[id] = { ...updated[id], scrollPosition: Math.max(0, updated[id].scrollPosition - Math.random() * 15 - 5) };
        });
        return updated;
      });
    }
  }, [selectedIds]);

  // Start profiles — connect to MoreLogin + CDP
  const handleStartProfiles = useCallback(async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await fetch('/backend-api/api/manual/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileIds: selectedIds }),
      });
      const data = await res.json();
      if (data.success) {
        setProfileStates(prev => {
          const updated = { ...prev };
          for (const r of data.results) {
            if (updated[r.profileId]) {
              updated[r.profileId] = { ...updated[r.profileId], status: r.status === 'connected' ? 'active' : 'idle' };
            }
          }
          return updated;
        });
      }
    } catch {}
  }, [selectedIds]);

  // Navigate to URL
  const handleNavigate = () => {
    if (!urlInput.trim() || selectedIds.length === 0) return;
    sendBatchCommand('navigate', { url: urlInput });
    setProfileStates(prev => {
      const updated = { ...prev };
      selectedIds.forEach(id => {
        if (updated[id]) updated[id] = { ...updated[id], currentArticle: urlInput, scrollPosition: 0, readProgress: 0 };
      });
      return updated;
    });
    setUrlInput('');
  };

  // Read article (butter smooth scroll)
  const handleReadArticle = () => {
    sendBatchCommand('readArticle', { url: urlInput || undefined });
    setProfileStates(prev => {
      const updated = { ...prev };
      selectedIds.forEach(id => {
        if (updated[id]) updated[id] = { ...updated[id], status: 'reading' };
      });
      return updated;
    });
  };

  return (
    <div className="flex h-full">
      {/* LEFT SIDEBAR — Profile List */}
      <div className="w-64 border-r border-gray-800 bg-gray-950 flex flex-col flex-shrink-0">
        <div className="p-3 border-b border-gray-800">
          <h2 className="text-sm font-bold text-white mb-2">Profiles</h2>
          <div className="flex gap-1">
            <button onClick={selectAll} className="flex-1 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded-lg">
              <CheckSquare size={10} className="inline mr-1" />All
            </button>
            <button onClick={deselectAll} className="flex-1 text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded-lg">
              <Square size={10} className="inline mr-1" />None
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {profiles.map(p => {
            const state = profileStates[p.id];
            const isSelected = selectedIds.includes(p.id);
            return (
              <button key={p.id} onClick={() => toggleSelect(p.id)}
                className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-all ${isSelected ? 'bg-green-900/30 border border-green-600/40' : 'bg-gray-900 border border-transparent hover:border-gray-700'}`}>
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${state?.status === 'active' ? 'bg-green-500 animate-pulse' : state?.status === 'reading' ? 'bg-emerald-500 animate-pulse' : 'bg-gray-600'}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-white truncate">{p.name}</p>
                  <div className="flex items-center gap-1 mt-0.5">
                    {getPlatformIcon(state?.platform || 'windows')}
                    <span className="text-xs text-gray-500">{p.os}</span>
                  </div>
                </div>
                {/* Scroll position bar */}
                <div className="w-1 h-8 bg-gray-800 rounded-full relative flex-shrink-0">
                  <div className="absolute bottom-0 w-full bg-green-500 rounded-full transition-all" style={{ height: `${state?.scrollPosition || 0}%` }} />
                </div>
                {isSelected && <span className="text-green-400 text-xs">✓</span>}
              </button>
            );
          })}
        </div>

        <div className="p-3 border-t border-gray-800 text-xs text-gray-500 text-center">
          {selectedIds.length} / {profiles.length} selected
        </div>
      </div>

      {/* MAIN AREA */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* TOP BAR — Batch Controls */}
        <div className="px-4 py-3 border-b border-gray-800 bg-gray-950/80 flex-shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-gray-500 mr-2">Batch ({selectedIds.length}):</span>

            <button onClick={handleStartProfiles} disabled={selectedIds.length === 0}
              className="bg-green-600 hover:bg-green-500 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all">🚀 Start & Connect</button>

            <div className="w-px h-5 bg-gray-700" />

            <button onClick={() => sendBatchCommand('scrollUp')} disabled={selectedIds.length === 0}
              className="bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1">
              <ArrowUp size={10} /> Scroll Up
            </button>
            <button onClick={() => sendBatchCommand('scrollDown')} disabled={selectedIds.length === 0}
              className="bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1">
              <ArrowDown size={10} /> Scroll Down
            </button>

            <div className="w-px h-5 bg-gray-700" />

            <button onClick={handleReadArticle} disabled={selectedIds.length === 0}
              className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1">
              <Globe size={10} /> Read Article
            </button>

            <button onClick={() => sendBatchCommand('stopReading')} disabled={selectedIds.length === 0}
              className="bg-red-800 hover:bg-red-700 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1">
              <StopCircle size={10} /> Stop
            </button>

            <div className="w-px h-5 bg-gray-700" />

            <button onClick={() => sendBatchCommand('openHomepage')} disabled={selectedIds.length === 0}
              className="bg-gray-800 hover:bg-gray-700 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all">🏠 Homepage</button>

            <button onClick={() => sendBatchCommand('googleSearch')} disabled={selectedIds.length === 0}
              className="bg-blue-800 hover:bg-blue-700 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1">
              <Search size={10} /> Google Search
            </button>

            <button onClick={() => sendBatchCommand('arrangeWindows')} disabled={selectedIds.length === 0}
              className="ml-auto bg-purple-800 hover:bg-purple-700 disabled:opacity-30 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-all">⊞ Arrange</button>
          </div>
        </div>

        {/* URL BAR */}
        <div className="px-4 py-2 border-b border-gray-800 bg-gray-900/50 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Globe size={14} className="text-gray-500" />
            <input type="text" value={urlInput} onChange={(e) => setUrlInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleNavigate()}
              placeholder="Enter article URL to navigate all selected profiles..."
              className="flex-1 bg-transparent text-white text-sm placeholder-gray-600 focus:outline-none" />
            <button onClick={handleNavigate} disabled={!urlInput.trim() || selectedIds.length === 0}
              className="bg-green-600 hover:bg-green-500 disabled:opacity-30 text-white px-3 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1">
              <ExternalLink size={10} /> Navigate
            </button>
          </div>
        </div>

        {/* MAIN CONTENT */}
        <div className="flex-1 overflow-y-auto p-4">
          {selectedIds.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <div className="text-5xl mb-4">👈</div>
              <p className="text-lg font-medium">Select profiles from sidebar</p>
              <p className="text-sm mt-1">Then use batch controls to navigate, scroll, and read articles</p>
            </div>
          ) : (
            <div className="space-y-3">
              {selectedIds.map(id => {
                const profile = profiles.find(p => p.id === id);
                const state = profileStates[id];
                if (!profile || !state) return null;
                return (
                  <div key={id} className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
                    <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-800">
                      <div className={`w-2 h-2 rounded-full ${state.status === 'active' ? 'bg-green-500 animate-pulse' : state.status === 'reading' ? 'bg-emerald-500 animate-pulse' : 'bg-gray-600'}`} />
                      <span className="font-semibold text-sm text-white">{profile.name}</span>
                      {getPlatformIcon(state.platform)}
                      <span className="text-xs text-gray-500">{profile.os}</span>
                      <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${
                        state.status === 'reading' ? 'bg-emerald-600/20 text-emerald-400 border border-emerald-600/30' :
                        state.status === 'active' ? 'bg-green-600/20 text-green-400 border border-green-600/30' :
                        'bg-gray-700/50 text-gray-400 border border-gray-600/30'
                      }`}>{state.status}</span>
                    </div>
                    <div className="p-4 grid grid-cols-3 gap-4">
                      {/* Scroll */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1.5 font-medium">Scroll Position</p>
                        <div className="flex items-center gap-2">
                          <button onClick={() => sendBatchCommand('scrollUp')} className="bg-gray-800 hover:bg-gray-700 text-white px-2 py-1 rounded text-xs">↑</button>
                          <div className="flex-1 h-2 bg-gray-800 rounded-full relative">
                            <div className="absolute left-0 top-0 h-full bg-green-600 rounded-full transition-all" style={{ width: `${state.scrollPosition}%` }} />
                          </div>
                          <button onClick={() => sendBatchCommand('scrollDown')} className="bg-gray-800 hover:bg-gray-700 text-white px-2 py-1 rounded text-xs">↓</button>
                          <span className="text-xs text-gray-500 w-8 text-right">{Math.round(state.scrollPosition)}%</span>
                        </div>
                      </div>
                      {/* Current Article */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1.5 font-medium">Current Article</p>
                        <p className="text-xs text-emerald-400 truncate">{state.currentArticle || 'None'}</p>
                        {state.readProgress > 0 && (
                          <div className="mt-1.5 h-1.5 bg-gray-800 rounded-full">
                            <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${state.readProgress}%` }} />
                          </div>
                        )}
                      </div>
                      {/* Quick Actions */}
                      <div>
                        <p className="text-xs text-gray-500 mb-1.5 font-medium">Quick Actions</p>
                        <div className="grid grid-cols-2 gap-1">
                          <button onClick={() => sendBatchCommand('readArticle')} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded text-xs">📖 Read</button>
                          <button onClick={() => sendBatchCommand('scrollToBottom')} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded text-xs">⬇ Bottom</button>
                          <button onClick={() => sendBatchCommand('goBack')} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded text-xs">← Back</button>
                          <button onClick={() => sendBatchCommand('refresh')} className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded text-xs">🔄 Refresh</button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
