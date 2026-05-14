import { useState, useCallback, useEffect } from 'react';
import type { Profile, Job, LogEntry, OS, TaskType, ProfileSiteSettings, ReadHistory, RateLimitConfig } from '../types';
import * as moreloginApi from '../services/moreloginApi';

function genId() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function osToOsId(os: OS): number {
  switch (os) {
    case 'Windows': return 1;
    case 'macOS': return 2;
    case 'Android': return 3;
    default: return 1;
  }
}

function detectOS(envName: string): OS {
  const lower = envName.toLowerCase();
  if (lower.includes('android')) return 'Android';
  if (lower.includes('mac') || lower.includes('ios')) return 'macOS';
  return 'Windows';
}

function parseProxyState(username: string): { state: string; city: string } {
  let state = 'US';
  let city = 'Unknown';
  const stateMatch = username.match(/state-([^_]+)/);
  const cityMatch = username.match(/city-([^_]+)/);
  if (stateMatch) state = stateMatch[1].replace(/-/g, ' ');
  if (cityMatch) city = cityMatch[1].replace(/-/g, ' ');
  return { state, city };
}

function generateDefaultFingerprint(os: OS) {
  const base = {
    timezone: 'America/New_York',
    language: 'en-US',
    resolution: '1920x1080',
    webGL: 'ANGLE (Intel HD Graphics)',
    canvas: 'canvas_' + genId(),
    audioContext: 'audio_' + genId(),
    cpu: [4, 8, 12, 16][Math.floor(Math.random() * 4)],
    ram: [4, 8, 16, 32][Math.floor(Math.random() * 4)],
    webRTC: 'disabled',
    geolocation: { lat: 34.05 + Math.random() * 10, lng: -118.24 + Math.random() * 10 },
    battery: Math.floor(Math.random() * 60) + 40,
  };

  if (os === 'Windows') {
    return { ...base, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' };
  } else if (os === 'macOS') {
    return { ...base, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36', macOsVersion: '14.0' };
  } else {
    return { ...base, userAgent: 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36', deviceModel: 'Pixel 7', androidVersion: '13', resolution: '1080x2400' };
  }
}

const STORAGE_KEY = 'mmb-sites-store';

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return null;
}

function saveState(state: any) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

export function useStore() {
  const saved = loadState();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [jobs, setJobs] = useState<Job[]>(saved?.jobs || []);
  const [logs, setLogs] = useState<LogEntry[]>(saved?.logs || []);
  const [activeTab, setActiveTabState] = useState<string>(saved?.activeTab || 'dashboard');
  const [profileSettings, setProfileSettings] = useState<ProfileSiteSettings[]>(saved?.profileSettings || []);
  const [readHistory, setReadHistory] = useState<ReadHistory[]>(saved?.readHistory || []);
  const [rateLimits, setRateLimits] = useState<RateLimitConfig[]>(saved?.rateLimits || []);
  const [loading, setLoading] = useState(false);

  const persist = useCallback((updates: any) => {
    const current = { jobs, logs, activeTab, profileSettings, readHistory, rateLimits, ...updates };
    saveState(current);
  }, [jobs, logs, activeTab, profileSettings, readHistory, rateLimits]);

  const addLog = useCallback((level: LogEntry['level'], message: string, profileId?: string, profileName?: string) => {
    const entry: LogEntry = { id: genId(), level, message, timestamp: Date.now(), profileId, profileName };
    setLogs(prev => {
      const next = [entry, ...prev].slice(0, 500);
      persist({ logs: next });
      return next;
    });
  }, [persist]);

  const setActiveTab = useCallback((tab: string) => {
    setActiveTabState(tab);
    persist({ activeTab: tab });
  }, [persist]);

  // Ensure every profile has its ProfileSiteSettings and RateLimit
  const ensureProfileData = useCallback((profileList: Profile[]) => {
    setProfileSettings(prev => {
      const existing = new Set(prev.map(s => s.profileId));
      const newSettings = profileList
        .filter(p => !existing.has(p.id))
        .map(p => ({
          profileId: p.id,
          readTimeMin: 30,
          readTimeMax: 300,
          scrollSpeed: 'medium' as const,
          trafficPreference: 'random' as const,
          commentEnabled: false,
          commentDailyCap: 3,
          adPauseDurationMin: 0.5,
          adPauseDurationMax: 2,
          startDelayMin: 5,
          startDelayMax: 30,
          sessionLimit: 7,
        }));
      if (newSettings.length === 0) return prev;
      const next = [...prev, ...newSettings];
      persist({ profileSettings: next });
      return next;
    });

    setRateLimits(prev => {
      const existing = new Set(prev.map(r => r.profileId));
      const newLimits = profileList
        .filter(p => !existing.has(p.id))
        .map(p => ({
          profileId: p.id,
          dailyReadCap: 20,
          dailyCommentCap: 5,
          sessionCooldownMin: 240,
          readsToday: 0,
          commentsToday: 0,
          lastResetAt: Date.now(),
        }));
      if (newLimits.length === 0) return prev;
      const next = [...prev, ...newLimits];
      persist({ rateLimits: next });
      return next;
    });
  }, [persist]);

  // ============ FETCH REAL PROFILES FROM MORELOGIN ============
  const fetchProfiles = useCallback(async () => {
    setLoading(true);
    try {
      // Use pageSize 10 (MoreLogin limit)
      const res = await moreloginApi.getProfiles(1, 10);
      if (res.code === 0 && res.data?.dataList) {
        let allProfiles = [...res.data.dataList];
        // Fetch additional pages
        if (res.data.pages > 1) {
          for (let page = 2; page <= Math.min(res.data.pages, 20); page++) {
            const extra = await moreloginApi.getProfiles(page, 10);
            if (extra.code === 0 && extra.data?.dataList) {
              allProfiles = [...allProfiles, ...extra.data.dataList];
            }
          }
        }

        const mapped: Profile[] = allProfiles.map((ml: any) => {
          const os = detectOS(ml.envName || '');
          const proxyData = ml.proxy || {};
          const proxyUsername = proxyData.username || '';
          const { state, city } = parseProxyState(proxyUsername);

          return {
            id: String(ml.id),
            name: ml.envName || `Profile ${ml.id}`,
            os,
            status: 'stopped' as const,
            proxy: {
              server: proxyData.proxyIp || 'us.smartproxy.net',
              port: 3120,
              username: proxyUsername,
              password: proxyData.password || '',
              state,
              city,
              life: '24hr' as const,
              sessionId: proxyUsername.split('session-').pop() || genId(),
              assignedAt: Date.now(),
              expiresAt: Date.now() + 86400000,
            },
            fingerprint: generateDefaultFingerprint(os),
            currentAction: 'Idle',
            createdAt: Date.now(),
            selected: false,
            envId: String(ml.id),
            ip: proxyData.exportIp || undefined,
          };
        });

        setProfiles(mapped);
        ensureProfileData(mapped);
        addLog('success', `Fetched ${mapped.length} profiles from MoreLogin (Total: ${res.data.total})`);
      } else {
        addLog('error', `MoreLogin API error: ${res.msg || 'Unknown'} (code: ${res.code})`);
      }
    } catch (err: any) {
      addLog('error', `Failed to connect to MoreLogin: ${err.message || 'Unknown error'}. Is MoreLogin running on port 40000?`);
    } finally {
      setLoading(false);
    }
  }, [addLog, ensureProfileData]);

  useEffect(() => {
    fetchProfiles();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ============ CREATE PROFILE ============
  const createProfile = useCallback(async (os: OS) => {
    try {
      addLog('info', `Creating new ${os} profile via MoreLogin API...`);
      const res = await moreloginApi.quickCreateProfile({
        browserTypeId: 1,
        operatorSystemId: osToOsId(os),
        quantity: 1,
      });
      if (res.code === 0 && res.data && res.data.length > 0) {
        addLog('success', `Profile created: ${res.data[0]}`);
        await fetchProfiles();
      } else {
        addLog('error', `Create failed: ${res.msg || 'Unknown'}`);
      }
    } catch (err: any) {
      addLog('error', `Create profile failed: ${err.message}`);
    }
  }, [addLog, fetchProfiles]);

  // ============ START PROFILE ============
  const pollProfileStatus = useCallback(async (profileId: string, profileName: string) => {
    await new Promise(r => setTimeout(r, 5000));
    try {
      const statusRes = await moreloginApi.getProfileStatus(profileId);
      if (statusRes.code === 0 && statusRes.data) {
        if (statusRes.data.status === 'running') {
          setProfiles(prev => prev.map(p => p.id === profileId
            ? { ...p, status: 'running' as const, currentAction: 'Active', ip: statusRes.data.debugPort ? `debug:${statusRes.data.debugPort}` : p.ip }
            : p));
          addLog('success', `Profile "${profileName}" running. Debug: ${statusRes.data.debugPort || 'N/A'}`, profileId, profileName);
        } else {
          setProfiles(prev => prev.map(p => p.id === profileId
            ? { ...p, status: 'stopped' as const, currentAction: 'Idle' } : p));
        }
      }
    } catch {
      setProfiles(prev => prev.map(p => p.id === profileId
        ? { ...p, status: 'error' as const, currentAction: 'Status check failed' } : p));
    }
  }, [addLog]);

  const startProfile = useCallback(async (profileId: string) => {
    const profile = profiles.find(p => p.id === profileId);
    if (!profile) return;

    setProfiles(prev => prev.map(p => p.id === profileId
      ? { ...p, status: 'starting' as const, currentAction: 'Connecting...' } : p));
    addLog('info', `Starting "${profile.name}"...`, profileId, profile.name);

    try {
      const res = await moreloginApi.startBrowserProfile(profileId);
      if (res.code === 0 && res.data && res.data.debugPort) {
        setProfiles(prev => prev.map(p => p.id === profileId
          ? { ...p, status: 'running' as const, currentAction: 'Active', ip: `debug:${res.data.debugPort}` } : p));
        addLog('success', `"${profile.name}" started. Debug port: ${res.data.debugPort}`, profileId, profile.name);
      } else if (res.code === -1) {
        addLog('warn', `Start timed out for "${profile.name}" — polling status...`, profileId, profile.name);
        await pollProfileStatus(profileId, profile.name);
      } else {
        setProfiles(prev => prev.map(p => p.id === profileId
          ? { ...p, status: 'error' as const, currentAction: 'Start failed' } : p));
        addLog('error', `Start failed: ${res.msg}`, profileId, profile.name);
      }
    } catch (err: any) {
      addLog('warn', `Start error: ${err.message} — polling status`, profileId, profile.name);
      await pollProfileStatus(profileId, profile.name);
    }
  }, [profiles, addLog, pollProfileStatus]);

  // ============ STOP PROFILE ============
  const stopProfile = useCallback(async (profileId: string) => {
    const profile = profiles.find(p => p.id === profileId);
    if (!profile) return;
    addLog('info', `Stopping "${profile.name}"...`, profileId, profile.name);
    try {
      const res = await moreloginApi.stopBrowserProfile(profileId);
      if (res.code === 0) {
        setProfiles(prev => prev.map(p => p.id === profileId
          ? { ...p, status: 'stopped' as const, ip: undefined, currentAction: 'Idle' } : p));
        addLog('success', `"${profile.name}" stopped.`, profileId, profile.name);
      } else {
        addLog('error', `Stop failed: ${res.msg}`, profileId, profile.name);
      }
    } catch (err: any) {
      addLog('error', `Stop error: ${err.message}`, profileId, profile.name);
    }
  }, [profiles, addLog]);

  // ============ DELETE PROFILE ============
  const deleteProfile = useCallback(async (profileId: string) => {
    const profile = profiles.find(p => p.id === profileId);
    if (!profile) return;
    addLog('warn', `Deleting "${profile.name}"...`, profileId, profile.name);
    try {
      const res = await moreloginApi.deleteProfiles([profileId]);
      if (res.code === 0) {
        setProfiles(prev => prev.filter(p => p.id !== profileId));
        setProfileSettings(prev => { const n = prev.filter(s => s.profileId !== profileId); persist({ profileSettings: n }); return n; });
        setRateLimits(prev => { const n = prev.filter(r => r.profileId !== profileId); persist({ rateLimits: n }); return n; });
        addLog('success', `"${profile.name}" deleted.`, profileId, profile.name);
      } else {
        addLog('error', `Delete failed: ${res.msg}`, profileId, profile.name);
      }
    } catch (err: any) {
      addLog('error', `Delete error: ${err.message}`, profileId, profile.name);
    }
  }, [profiles, addLog, persist]);

  // ============ RECREATE (Refresh Fingerprint) ============
  const recreateProfile = useCallback(async (profileId: string) => {
    const profile = profiles.find(p => p.id === profileId);
    if (!profile) return;
    addLog('info', `Refreshing fingerprint for "${profile.name}"...`, profileId, profile.name);
    try {
      const res = await moreloginApi.refreshFingerprint(profileId);
      if (res.code === 0) {
        setProfiles(prev => prev.map(p => p.id === profileId
          ? { ...p, fingerprint: generateDefaultFingerprint(p.os), status: 'stopped' as const, currentAction: 'Idle', ip: undefined }
          : p));
        addLog('success', `Fingerprint refreshed for "${profile.name}"`, profileId, profile.name);
      } else {
        addLog('error', `Refresh failed: ${res.msg}`, profileId, profile.name);
      }
    } catch (err: any) {
      addLog('error', `Refresh error: ${err.message}`, profileId, profile.name);
    }
  }, [profiles, addLog]);

  const toggleSelect = useCallback((id: string) => {
    setProfiles(prev => prev.map(p => p.id === id ? { ...p, selected: !p.selected } : p));
  }, []);

  const selectAll = useCallback(() => {
    setProfiles(prev => prev.map(p => ({ ...p, selected: true })));
  }, []);

  const deselectAll = useCallback(() => {
    setProfiles(prev => prev.map(p => ({ ...p, selected: false })));
  }, []);

  const startSelected = useCallback(() => {
    profiles.filter(p => p.selected && p.status === 'stopped').forEach(p => startProfile(p.id));
  }, [profiles, startProfile]);

  const stopSelected = useCallback(() => {
    profiles.filter(p => p.selected && (p.status === 'running' || p.status === 'starting')).forEach(p => stopProfile(p.id));
  }, [profiles, stopProfile]);

  const renewProxy = useCallback((profileId: string) => {
    setProfiles(prev => prev.map(p => {
      if (p.id !== profileId) return p;
      const newSession = genId();
      const newUsername = p.proxy.username.replace(/session-[^_]+/, `session-${newSession}`);
      return { ...p, proxy: { ...p.proxy, sessionId: newSession, username: newUsername, assignedAt: Date.now() } };
    }));
    const p = profiles.find(p => p.id === profileId);
    if (p) addLog('success', `Proxy renewed for "${p.name}"`, profileId, p.name);
  }, [profiles, addLog]);

  const addJob = useCallback((profileId: string, taskType: TaskType, details?: string) => {
    const profile = profiles.find(p => p.id === profileId);
    const job: Job = {
      id: genId(),
      profileId,
      profileName: profile?.name || 'Unknown',
      taskType,
      status: 'pending',
      retryCount: 0,
      createdAt: Date.now(),
      details,
    };
    setJobs(prev => { const n = [job, ...prev]; persist({ jobs: n }); return n; });
    addLog('info', `Job: ${taskType} for ${profile?.name}`, profileId, profile?.name);
  }, [profiles, persist, addLog]);

  const retryJob = useCallback((id: string) => {
    setJobs(prev => {
      const n = prev.map(j => j.id === id ? { ...j, status: 'pending' as const, retryCount: j.retryCount + 1 } : j);
      persist({ jobs: n });
      return n;
    });
  }, [persist]);

  const clearLogs = useCallback(() => {
    setLogs([]);
    persist({ logs: [] });
  }, [persist]);

  const addReadHistory = useCallback((entry: Omit<ReadHistory, 'id'>) => {
    const record: ReadHistory = { ...entry, id: genId() };
    setReadHistory(prev => { const n = [record, ...prev].slice(0, 2000); persist({ readHistory: n }); return n; });
  }, [persist]);

  const updateProfileSettings = useCallback((profileId: string, updates: Partial<ProfileSiteSettings>) => {
    setProfileSettings(prev => {
      const n = prev.map(s => s.profileId === profileId ? { ...s, ...updates } : s);
      persist({ profileSettings: n });
      return n;
    });
  }, [persist]);

  const updateRateLimit = useCallback((profileId: string, updates: Partial<RateLimitConfig>) => {
    setRateLimits(prev => {
      const n = prev.map(r => r.profileId === profileId ? { ...r, ...updates } : r);
      persist({ rateLimits: n });
      return n;
    });
  }, [persist]);

  return {
    profiles, jobs, logs, activeTab, profileSettings, readHistory, rateLimits, loading,
    setActiveTab, fetchProfiles,
    createProfile, startProfile, stopProfile, deleteProfile, recreateProfile,
    toggleSelect, selectAll, deselectAll, startSelected, stopSelected,
    addJob, retryJob, clearLogs, renewProxy,
    addReadHistory, updateProfileSettings, updateRateLimit, addLog,
  };
}
