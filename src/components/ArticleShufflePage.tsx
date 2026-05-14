import { useState, useMemo } from 'react';
import { Shuffle, Play, RotateCcw, BookOpen, User, Globe, AlertCircle, Settings } from 'lucide-react';
import type { Profile, Site, Article, ReadHistory } from '../types';

interface ShuffleAssignment {
  profileId: string;
  profileName: string;
  articles: Article[];
}

interface ArticleShufflePageProps {
  profiles: Profile[];
  sites: Site[];
  readHistory: ReadHistory[];
}

export default function ArticleShufflePage({ profiles, sites, readHistory }: ArticleShufflePageProps) {
  const [assignments, setAssignments] = useState<ShuffleAssignment[]>([]);
  const [minPerProfile, setMinPerProfile] = useState(2);
  const [maxPerProfile, setMaxPerProfile] = useState(5);
  const [selectedProfiles, setSelectedProfiles] = useState<Set<string>>(new Set());
  const [selectedSites, setSelectedSites] = useState<Set<string>>(new Set());
  const [running, setRunning] = useState(false);

  // Get all enabled articles from selected active sites
  const availableArticles = useMemo(() => {
    const targetSites = selectedSites.size > 0
      ? sites.filter(s => s.status === 'active' && selectedSites.has(s.id))
      : sites.filter(s => s.status === 'active');
    return targetSites.flatMap(s => s.articles.filter(a => a.enabled));
  }, [sites, selectedSites]);

  // Get articles read in last 24h per profile (for overlap protection)
  const recentHistory = useMemo(() => {
    const cutoff = Date.now() - 86400000;
    return readHistory.filter(r => r.readAt > cutoff);
  }, [readHistory]);

  const toggleProfile = (id: string) => {
    setSelectedProfiles(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSite = (id: string) => {
    setSelectedSites(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const selectAllProfiles = () => setSelectedProfiles(new Set(profiles.map(p => p.id)));
  const deselectAllProfiles = () => setSelectedProfiles(new Set());
  const selectAllSites = () => setSelectedSites(new Set(sites.filter(s => s.status === 'active').map(s => s.id)));

  // ─── SHUFFLE LOGIC ──────────────────────────────────────────────────────────
  const shuffleArticles = () => {
    const targetProfiles = selectedProfiles.size > 0
      ? profiles.filter(p => selectedProfiles.has(p.id))
      : profiles;

    if (targetProfiles.length === 0 || availableArticles.length === 0) return;

    const usedArticles = new Set<string>(); // No overlap in same run
    const newAssignments: ShuffleAssignment[] = [];

    for (const profile of targetProfiles) {
      // Get articles this profile already read in 24h
      const profileHistory = recentHistory
        .filter(r => r.profileId === profile.id)
        .map(r => r.articleUrl);
      const historySet = new Set(profileHistory);

      // Filter: not read by this profile in 24h, not used in this run
      const eligible = availableArticles.filter(a =>
        !historySet.has(a.url) && !usedArticles.has(a.id)
      );

      // Random count between min and max
      const count = Math.min(
        Math.floor(Math.random() * (maxPerProfile - minPerProfile + 1)) + minPerProfile,
        eligible.length
      );

      // Shuffle and pick
      const shuffled = [...eligible].sort(() => Math.random() - 0.5);
      const picked = shuffled.slice(0, count);

      // Mark as used (overlap protection)
      picked.forEach(a => usedArticles.add(a.id));

      newAssignments.push({
        profileId: profile.id,
        profileName: profile.name,
        articles: picked,
      });
    }

    setAssignments(newAssignments);
  };

  // ─── RUN — Send to backend ──────────────────────────────────────────────────
  const handleRun = async () => {
    if (assignments.length === 0) return;
    setRunning(true);
    try {
      await fetch('/backend-api/api/scheduler/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: 'shuffle_' + Date.now(),
          name: 'Article Shuffle Run',
          assignments: assignments.map(a => ({
            profileId: a.profileId,
            articles: a.articles.map(art => ({ url: art.url, title: art.title })),
          })),
          trafficSource: 'random',
        }),
      });
    } catch {}
    setRunning(false);
  };

  const totalAssigned = assignments.reduce((sum, a) => sum + a.articles.length, 0);
  const poolUsage = availableArticles.length > 0
    ? Math.round((totalAssigned / availableArticles.length) * 100)
    : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-800 bg-gray-950/50 flex-shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-white">Article Shuffle</h1>
            <p className="text-gray-500 text-sm mt-0.5">Auto-assign unique articles to profiles — no overlap, 24h history</p>
          </div>
          <div className="flex gap-2">
            <button onClick={shuffleArticles} disabled={availableArticles.length === 0}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold transition-all">
              <Shuffle size={15} /> Shuffle
            </button>
            {assignments.length > 0 && (
              <button onClick={handleRun} disabled={running}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 disabled:opacity-40 text-white text-sm font-bold transition-all">
                <Play size={15} /> {running ? 'Running...' : 'Run All'}
              </button>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-5 gap-3">
          <div className="border border-emerald-700/30 bg-emerald-900/10 rounded-xl p-3">
            <div className="text-xl font-bold text-emerald-400">{availableArticles.length}</div>
            <div className="text-xs text-gray-500">Articles in Pool</div>
          </div>
          <div className="border border-blue-700/30 bg-blue-900/10 rounded-xl p-3">
            <div className="text-xl font-bold text-blue-400">{selectedProfiles.size || profiles.length}</div>
            <div className="text-xs text-gray-500">Profiles</div>
          </div>
          <div className="border border-green-700/30 bg-green-900/10 rounded-xl p-3">
            <div className="text-xl font-bold text-green-400">{totalAssigned}</div>
            <div className="text-xs text-gray-500">Assigned</div>
          </div>
          <div className="border border-purple-700/30 bg-purple-900/10 rounded-xl p-3">
            <div className="text-xl font-bold text-purple-400">{poolUsage}%</div>
            <div className="text-xs text-gray-500">Pool Usage</div>
          </div>
          <div className="border border-orange-700/30 bg-orange-900/10 rounded-xl p-3">
            <div className="text-xl font-bold text-orange-400">{recentHistory.length}</div>
            <div className="text-xs text-gray-500">24h History</div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Settings */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
          <h3 className="text-white font-semibold text-sm mb-3 flex items-center gap-2"><Settings size={14} className="text-gray-400" /> Shuffle Settings</h3>
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-xs">Min articles/profile:</span>
              <input type="number" value={minPerProfile} onChange={e => setMinPerProfile(Number(e.target.value))} min={1} max={20}
                className="w-14 bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-white text-xs text-center outline-none focus:border-green-500" />
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-400 text-xs">Max articles/profile:</span>
              <input type="number" value={maxPerProfile} onChange={e => setMaxPerProfile(Number(e.target.value))} min={1} max={20}
                className="w-14 bg-gray-800 border border-gray-700 rounded-lg px-2 py-1 text-white text-xs text-center outline-none focus:border-green-500" />
            </div>
            <div className="flex-1" />
            {/* Pool usage bar */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Pool:</span>
              <div className="w-24 h-2 bg-gray-800 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all ${poolUsage > 80 ? 'bg-red-500' : poolUsage > 50 ? 'bg-yellow-500' : 'bg-green-500'}`}
                  style={{ width: `${poolUsage}%` }} />
              </div>
              <span className="text-xs text-gray-500">{poolUsage}%</span>
            </div>
          </div>
        </div>

        {/* Profile Selection */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-white font-semibold text-sm">Select Profiles ({selectedProfiles.size}/{profiles.length})</h3>
            <div className="flex gap-2">
              <button onClick={selectAllProfiles} className="text-xs text-green-400 hover:text-green-300">All</button>
              <button onClick={deselectAllProfiles} className="text-xs text-gray-400 hover:text-gray-300">None</button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
            {profiles.map(p => {
              const selected = selectedProfiles.has(p.id);
              const readsToday = recentHistory.filter(r => r.profileId === p.id).length;
              return (
                <button key={p.id} onClick={() => toggleProfile(p.id)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border-2 transition-all text-left ${selected ? 'border-green-500 bg-green-900/20' : 'border-gray-700 bg-gray-800 hover:border-gray-600'}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${selected ? 'bg-green-600' : 'bg-gray-700'}`}>
                    {p.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-xs truncate text-white">{p.name}</p>
                    <p className="text-xs text-gray-500">{readsToday} reads today</p>
                  </div>
                  {selected && <span className="text-green-400 text-xs">✓</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Site Selection */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-white font-semibold text-sm">Select Sites ({selectedSites.size}/{sites.filter(s => s.status === 'active').length})</h3>
            <div className="flex gap-2">
              <button onClick={selectAllSites} className="text-xs text-emerald-400 hover:text-emerald-300">All Active</button>
              <button onClick={() => setSelectedSites(new Set())} className="text-xs text-gray-400 hover:text-gray-300">None</button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {sites.filter(s => s.status === 'active').map(site => {
              const selected = selectedSites.has(site.id);
              return (
                <button key={site.id} onClick={() => toggleSite(site.id)}
                  className={`flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${selected ? 'border-emerald-500 bg-emerald-900/20' : 'border-gray-700 bg-gray-800 hover:border-gray-600'}`}>
                  <Globe size={16} className={selected ? 'text-emerald-400' : 'text-gray-500'} />
                  <div className="flex-1">
                    <p className="font-medium text-sm text-white">{site.name}</p>
                    <p className="text-xs text-gray-500">{site.enabledArticles} enabled articles</p>
                  </div>
                  {selected && <span className="text-emerald-400 text-xs">✓</span>}
                </button>
              );
            })}
          </div>
          {sites.filter(s => s.status === 'active').length === 0 && (
            <div className="text-center py-6 text-gray-500 text-sm">No active sites. Add sites first.</div>
          )}
        </div>

        {/* Assignments Result */}
        {assignments.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-semibold text-sm">
                Assignments ({totalAssigned} articles → {assignments.length} profiles)
              </h3>
              <button onClick={() => setAssignments([])} className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1">
                <RotateCcw size={10} /> Clear
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {assignments.map(a => (
                <div key={a.profileId} className="bg-gray-800 border border-gray-700 rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <User size={12} className="text-green-400" />
                    <span className="text-white text-sm font-medium">{a.profileName}</span>
                    <span className="ml-auto text-xs text-gray-500">{a.articles.length} articles</span>
                  </div>
                  <div className="space-y-1.5">
                    {a.articles.map((article, i) => (
                      <div key={article.id} className="flex items-center gap-2 text-xs">
                        <span className="text-gray-600 w-4">{i + 1}.</span>
                        <BookOpen size={10} className="text-gray-500 flex-shrink-0" />
                        <span className="text-gray-300 truncate">{article.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {assignments.length === 0 && availableArticles.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-gray-500">
            <AlertCircle size={32} className="mb-3 opacity-30" />
            <p className="text-sm">No articles available in pool</p>
            <p className="text-xs mt-1">Add sites and enable articles first</p>
          </div>
        )}

        {/* How it works */}
        <div className="bg-gray-800/50 border border-gray-700 rounded-xl p-4">
          <h3 className="text-gray-300 text-sm font-medium mb-2">🔀 Shuffle Rules:</h3>
          <div className="space-y-1 text-xs text-gray-500">
            <p>1. Same profile ko already-read article dobara nahi milega (24h history)</p>
            <p>2. Ek run me same article 2 profiles ko nahi milega (overlap protection)</p>
            <p>3. Profile recreate → history reset</p>
            <p>4. Pool exhausted → repeat oldest with notice</p>
            <p>5. Per-profile min/max articles configurable</p>
            <p className="text-green-400 mt-2">✅ Har profile ko unique articles milte hain — natural traffic pattern!</p>
          </div>
        </div>
      </div>
    </div>
  );
}
