import { useState, useEffect } from 'react';
import { Plus, Play, Trash2, Edit3, Clock, Users, Globe, X, Square, Calendar } from 'lucide-react';
import type { Profile, Site } from '../types';

interface ArticleSelection {
  siteId: string;
  articleUrls: string[];
}

interface Schedule {
  id: string;
  name: string;
  selectedProfiles: string[];
  selectedSites: string[];
  articleSelections: ArticleSelection[];
  profileDelayMin: number;
  profileDelayMax: number;
  articleDelayMin: number;
  articleDelayMax: number;
  runMode: 'manual' | 'scheduled';
  scheduledTime: string;
  repeatEnabled: boolean;
  repeatInterval: string;
  trafficSource: 'random' | 'google' | 'direct' | 'internal';
  status: 'idle' | 'running' | 'completed' | 'scheduled';
  createdAt: string;
  lastRun: string | null;
  nextRun: string | null;
}

interface SchedulerPageProps {
  profiles: Profile[];
  sites: Site[];
}

const generateId = () => Math.random().toString(36).slice(2, 11);

export default function SchedulerPage({ profiles, sites }: SchedulerPageProps) {
  const [view, setView] = useState<'list' | 'create'>('list');
  const [schedules, setSchedules] = useState<Schedule[]>(() => {
    try { const d = localStorage.getItem('mmb_sites_schedules'); return d ? JSON.parse(d) : []; } catch { return []; }
  });
  const [editingSchedule, setEditingSchedule] = useState<Schedule | null>(null);
  const [activeStep, setActiveStep] = useState(1);

  useEffect(() => {
    try { localStorage.setItem('mmb_sites_schedules', JSON.stringify(schedules)); } catch {}
  }, [schedules]);

  const handleCreate = () => {
    setEditingSchedule({
      id: generateId(), name: '', selectedProfiles: [], selectedSites: [],
      articleSelections: [], profileDelayMin: 5, profileDelayMax: 30,
      articleDelayMin: 20, articleDelayMax: 60, runMode: 'manual',
      scheduledTime: '', repeatEnabled: false, repeatInterval: '6hr',
      trafficSource: 'random', status: 'idle',
      createdAt: new Date().toISOString().split('T')[0], lastRun: null, nextRun: null,
    });
    setActiveStep(1);
    setView('create');
  };

  const handleSave = () => {
    if (!editingSchedule) return;
    const toSave = { ...editingSchedule };
    if (toSave.runMode === 'scheduled' && toSave.scheduledTime) {
      toSave.status = 'scheduled';
      toSave.nextRun = toSave.scheduledTime;
    }
    setSchedules(prev => {
      const exists = prev.find(s => s.id === toSave.id);
      return exists ? prev.map(s => s.id === toSave.id ? toSave : s) : [...prev, toSave];
    });
    setView('list');
  };

  const handleRun = async (id: string) => {
    setSchedules(p => p.map(s => s.id === id ? { ...s, status: 'running', lastRun: new Date().toISOString() } : s));
    const schedule = schedules.find(s => s.id === id);
    if (!schedule) return;
    // Send to backend
    try {
      await fetch('/backend-api/api/scheduler/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(schedule),
      });
    } catch {}
  };

  const handleDelete = (id: string) => setSchedules(prev => prev.filter(s => s.id !== id));

  const statusColors: Record<string, string> = {
    idle: 'bg-gray-600', running: 'bg-green-500 animate-pulse',
    completed: 'bg-blue-500', scheduled: 'bg-purple-500',
  };

  return (
    <div className="flex flex-col h-full">
      {view === 'list' && (
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-800 bg-gray-950/50 flex-shrink-0">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h1 className="text-2xl font-bold text-white">Scheduler</h1>
                <p className="text-gray-500 text-sm mt-0.5">
                  {schedules.length} schedules • {schedules.filter(s => s.status === 'running').length} running
                </p>
              </div>
              <button onClick={handleCreate}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold shadow-lg shadow-green-900/30 transition-all">
                <Plus size={15} /> New Schedule
              </button>
            </div>
            <div className="grid grid-cols-4 gap-3">
              {[
                { label: 'Total', val: schedules.length, icon: '📋', color: 'border-blue-700/30 bg-blue-900/10' },
                { label: 'Running', val: schedules.filter(s => s.status === 'running').length, icon: '▶️', color: 'border-green-700/30 bg-green-900/10' },
                { label: 'Scheduled', val: schedules.filter(s => s.status === 'scheduled').length, icon: '⏰', color: 'border-purple-700/30 bg-purple-900/10' },
                { label: 'Sites', val: sites.filter(s => s.status === 'active').length, icon: '🌐', color: 'border-emerald-700/30 bg-emerald-900/10' },
              ].map(s => (
                <div key={s.label} className={`border rounded-xl p-3 ${s.color}`}>
                  <div className="text-lg">{s.icon}</div>
                  <div className="text-xl font-bold text-white">{s.val}</div>
                  <div className="text-gray-500 text-xs">{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Schedule List */}
          <div className="flex-1 overflow-y-auto p-6">
            {schedules.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64">
                <div className="text-6xl mb-4">📅</div>
                <h3 className="text-gray-400 font-semibold text-lg mb-2">No Schedules Yet</h3>
                <p className="text-gray-600 text-sm mb-6">Create a schedule to automate article reading across profiles</p>
                <button onClick={handleCreate}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-green-600 hover:bg-green-500 text-white text-sm font-semibold transition-all">
                  <Plus size={16} /> Create First Schedule
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {schedules.map(s => (
                  <div key={s.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 hover:border-gray-700 transition-all">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h3 className="text-lg font-bold text-white">{s.name || 'Unnamed'}</h3>
                          <span className={`${statusColors[s.status]} text-white text-xs px-2 py-0.5 rounded-full font-medium`}>{s.status.toUpperCase()}</span>
                          <span className="bg-gray-800 text-gray-400 text-xs px-2 py-0.5 rounded-full">
                            {s.runMode === 'scheduled' ? '⏰ Scheduled' : '🖱️ Manual'}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-gray-400">
                          <span className="flex items-center gap-1"><Users size={12} /> {s.selectedProfiles.length} profiles</span>
                          <span className="flex items-center gap-1"><Globe size={12} /> {s.selectedSites.length} sites</span>
                          <span className="flex items-center gap-1"><Clock size={12} /> {s.articleDelayMin}-{s.articleDelayMax}s delay</span>
                          <span className="capitalize">{s.trafficSource}</span>
                        </div>
                        {s.nextRun && <p className="text-xs text-purple-400 mt-1">Next: {new Date(s.nextRun).toLocaleString()}</p>}
                        {s.lastRun && <p className="text-xs text-gray-500 mt-0.5">Last: {new Date(s.lastRun).toLocaleString()}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleRun(s.id)} className="bg-green-700 hover:bg-green-600 text-white px-3 py-2 rounded-xl text-sm"><Play size={14} /></button>
                        <button onClick={() => { setEditingSchedule(s); setActiveStep(1); setView('create'); }} className="bg-gray-800 hover:bg-gray-700 text-white px-3 py-2 rounded-xl text-sm"><Edit3 size={14} /></button>
                        <button onClick={() => handleDelete(s.id)} className="bg-red-900/40 hover:bg-red-800/60 text-red-400 px-3 py-2 rounded-xl text-sm"><Trash2 size={14} /></button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE/EDIT WIZARD */}
      {view === 'create' && editingSchedule && (
        <div className="flex flex-col h-full">
          {/* Wizard Header */}
          <div className="px-6 py-4 border-b border-gray-800 bg-gray-950/50 flex-shrink-0">
            <div className="flex items-center gap-3 mb-4">
              <button onClick={() => setView('list')} className="text-gray-400 hover:text-white text-sm">← Back</button>
              <span className="text-gray-600">/</span>
              <span className="text-white font-semibold">{editingSchedule.name || 'New Schedule'}</span>
            </div>
            <div className="flex items-center justify-between relative">
              <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-800 z-0" />
              <div className="absolute top-5 left-0 h-0.5 bg-green-600 z-0 transition-all duration-500" style={{ width: `${((activeStep - 1) / 3) * 100}%` }} />
              {[
                { num: 1, label: 'Name & Profiles', icon: '📝' },
                { num: 2, label: 'Sites & Articles', icon: '🌐' },
                { num: 3, label: 'Timer & Delays', icon: '⏰' },
                { num: 4, label: 'Review', icon: '✅' },
              ].map(step => (
                <div key={step.num} className="flex flex-col items-center z-10">
                  <button onClick={() => step.num < activeStep && setActiveStep(step.num)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all
                      ${activeStep === step.num ? 'bg-green-600 border-green-500 text-white shadow-lg shadow-green-900/50'
                        : activeStep > step.num ? 'bg-green-900 border-green-600 text-green-300'
                        : 'bg-gray-900 border-gray-700 text-gray-500'}`}>
                    {activeStep > step.num ? '✓' : step.icon}
                  </button>
                  <span className={`text-xs mt-2 font-medium ${activeStep === step.num ? 'text-green-400' : 'text-gray-500'}`}>{step.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Wizard Content */}
          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-3xl mx-auto">
              {activeStep === 1 && (
                <div className="space-y-6">
                  <div><h2 className="text-xl font-bold mb-1">📝 Schedule Name & Profiles</h2></div>
                  <input type="text" value={editingSchedule.name} onChange={e => setEditingSchedule({ ...editingSchedule, name: e.target.value })}
                    placeholder="e.g. Morning Traffic Boost, SEO Campaign..."
                    className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-green-500" />
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="font-semibold text-gray-200">Profiles <span className="text-green-400">({editingSchedule.selectedProfiles.length})</span></label>
                      <button onClick={() => setEditingSchedule({ ...editingSchedule, selectedProfiles: editingSchedule.selectedProfiles.length === profiles.length ? [] : profiles.map(p => p.id) })}
                        className="text-xs text-green-400 hover:text-green-300">{editingSchedule.selectedProfiles.length === profiles.length ? 'Deselect All' : 'Select All'}</button>
                    </div>
                    <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto">
                      {profiles.map(p => {
                        const selected = editingSchedule.selectedProfiles.includes(p.id);
                        return (
                          <button key={p.id} onClick={() => {
                            const sel = selected ? editingSchedule.selectedProfiles.filter(x => x !== p.id) : [...editingSchedule.selectedProfiles, p.id];
                            setEditingSchedule({ ...editingSchedule, selectedProfiles: sel });
                          }}
                            className={`flex items-center gap-3 p-2.5 rounded-xl border-2 transition-all text-left ${selected ? 'border-green-500 bg-green-900/20' : 'border-gray-700 bg-gray-800 hover:border-gray-600'}`}>
                            <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${selected ? 'bg-green-600' : 'bg-gray-700'}`}>{p.name.charAt(0)}</div>
                            <div className="flex-1 min-w-0"><p className="font-medium text-xs truncate">{p.name}</p><p className="text-xs text-gray-500">{p.os}</p></div>
                            {selected && <span className="text-green-400 text-xs">✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {activeStep === 2 && (
                <div className="space-y-6">
                  <div><h2 className="text-xl font-bold mb-1">🌐 Sites & Articles</h2><p className="text-gray-400 text-sm">Select which sites to read from — articles will be auto-assigned</p></div>
                  <div className="grid grid-cols-1 gap-2">
                    {sites.filter(s => s.status === 'active').map(site => {
                      const selected = editingSchedule.selectedSites.includes(site.id);
                      return (
                        <button key={site.id} onClick={() => {
                          const sel = selected ? editingSchedule.selectedSites.filter(x => x !== site.id) : [...editingSchedule.selectedSites, site.id];
                          setEditingSchedule({ ...editingSchedule, selectedSites: sel });
                        }}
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
                    <div className="bg-gray-800 rounded-xl p-4 text-center text-gray-500 text-sm">No active sites. Add sites first.</div>
                  )}
                  <div>
                    <label className="text-gray-400 text-xs mb-2 block">Traffic Source</label>
                    <div className="grid grid-cols-4 gap-2">
                      {(['random', 'google', 'direct', 'internal'] as const).map(src => (
                        <button key={src} onClick={() => setEditingSchedule({ ...editingSchedule, trafficSource: src })}
                          className={`p-2 rounded-xl border text-xs text-center capitalize ${editingSchedule.trafficSource === src ? 'border-green-500 bg-green-900/20 text-green-400' : 'border-gray-700 bg-gray-800 text-gray-400'}`}>
                          {src}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeStep === 3 && (
                <div className="space-y-6">
                  <div><h2 className="text-xl font-bold mb-1">⏰ Timer & Delays</h2></div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-gray-400 text-xs mb-1 block">Run Mode</label>
                      <select value={editingSchedule.runMode} onChange={e => setEditingSchedule({ ...editingSchedule, runMode: e.target.value as any })}
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none">
                        <option value="manual">Manual (click to run)</option>
                        <option value="scheduled">Scheduled (auto-run)</option>
                      </select>
                    </div>
                    {editingSchedule.runMode === 'scheduled' && (
                      <>
                        <div>
                          <label className="text-gray-400 text-xs mb-1 block">Schedule Time</label>
                          <input type="datetime-local" value={editingSchedule.scheduledTime}
                            onChange={e => setEditingSchedule({ ...editingSchedule, scheduledTime: e.target.value })}
                            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                        </div>
                        <div>
                          <label className="text-gray-400 text-xs mb-1 block">Repeat</label>
                          <select value={editingSchedule.repeatInterval} onChange={e => setEditingSchedule({ ...editingSchedule, repeatInterval: e.target.value, repeatEnabled: true })}
                            className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none">
                            <option value="1hr">Every 1 hour</option>
                            <option value="3hr">Every 3 hours</option>
                            <option value="6hr">Every 6 hours</option>
                            <option value="12hr">Every 12 hours</option>
                            <option value="daily">Daily</option>
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-gray-400 text-xs mb-1 block">Profile Start Delay Min (sec)</label>
                      <input type="number" value={editingSchedule.profileDelayMin}
                        onChange={e => setEditingSchedule({ ...editingSchedule, profileDelayMin: Number(e.target.value) })}
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                    </div>
                    <div>
                      <label className="text-gray-400 text-xs mb-1 block">Profile Start Delay Max (sec)</label>
                      <input type="number" value={editingSchedule.profileDelayMax}
                        onChange={e => setEditingSchedule({ ...editingSchedule, profileDelayMax: Number(e.target.value) })}
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                    </div>
                    <div>
                      <label className="text-gray-400 text-xs mb-1 block">Article Delay Min (sec)</label>
                      <input type="number" value={editingSchedule.articleDelayMin}
                        onChange={e => setEditingSchedule({ ...editingSchedule, articleDelayMin: Number(e.target.value) })}
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                    </div>
                    <div>
                      <label className="text-gray-400 text-xs mb-1 block">Article Delay Max (sec)</label>
                      <input type="number" value={editingSchedule.articleDelayMax}
                        onChange={e => setEditingSchedule({ ...editingSchedule, articleDelayMax: Number(e.target.value) })}
                        className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm outline-none" />
                    </div>
                  </div>
                </div>
              )}

              {activeStep === 4 && (
                <div className="space-y-6">
                  <div><h2 className="text-xl font-bold mb-1">✅ Review</h2></div>
                  <div className="bg-gray-800 rounded-xl p-5 space-y-3">
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Name</span><span className="text-white text-sm font-medium">{editingSchedule.name}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Profiles</span><span className="text-green-400 text-sm font-medium">{editingSchedule.selectedProfiles.length}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Sites</span><span className="text-emerald-400 text-sm font-medium">{editingSchedule.selectedSites.length}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Traffic Source</span><span className="text-white text-sm capitalize">{editingSchedule.trafficSource}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Run Mode</span><span className="text-white text-sm">{editingSchedule.runMode}</span></div>
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Profile Delay</span><span className="text-white text-sm">{editingSchedule.profileDelayMin}-{editingSchedule.profileDelayMax}s</span></div>
                    <div className="flex justify-between"><span className="text-gray-400 text-sm">Article Delay</span><span className="text-white text-sm">{editingSchedule.articleDelayMin}-{editingSchedule.articleDelayMax}s</span></div>
                    {editingSchedule.runMode === 'scheduled' && (
                      <div className="flex justify-between"><span className="text-gray-400 text-sm">Repeat</span><span className="text-purple-400 text-sm">{editingSchedule.repeatInterval}</span></div>
                    )}
                  </div>
                  <div className="bg-green-900/20 border border-green-800/40 rounded-xl p-3 text-sm text-green-300">
                    ✅ {editingSchedule.selectedProfiles.length} profiles will read articles from {editingSchedule.selectedSites.length} sites via {editingSchedule.trafficSource} traffic
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Wizard Footer */}
          <div className="px-6 py-4 border-t border-gray-800 bg-gray-950/50 flex-shrink-0 flex justify-between">
            <button onClick={() => activeStep > 1 ? setActiveStep(activeStep - 1) : setView('list')}
              className="bg-gray-800 hover:bg-gray-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-all">← Previous</button>
            {activeStep < 4 ? (
              <button onClick={() => setActiveStep(activeStep + 1)}
                disabled={activeStep === 1 && !editingSchedule.name.trim()}
                className="bg-green-600 hover:bg-green-500 disabled:opacity-40 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-all">Next Step →</button>
            ) : (
              <button onClick={handleSave}
                className="bg-green-600 hover:bg-green-500 text-white px-6 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-green-900/30">✓ Save Schedule</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
