import { useState, useEffect } from 'react';
import { Save, RefreshCw, Globe, Database, Server, Clock, Shield, Eye, EyeOff } from 'lucide-react';

export default function SettingsPage() {
  const [saved, setSaved] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [settings, setSettings] = useState(() => {
    try {
      const d = localStorage.getItem('mmb-sites-settings-full');
      if (d) return JSON.parse(d);
    } catch {}
    return {
      moreloginBaseUrl: 'http://127.0.0.1:40000',
      moreloginApiKey: '0df5ef07ccfd376ba7461deab39c040f6f80db8fc5829bfd',
      moreloginSecurityEnabled: true,
      proxyServer: 'us.smartproxy.net',
      proxyPort: '3120',
      proxyPassword: 'xEdCpOSFn3nd4ixu',
      proxyPrefix: 'smart-pwgbkxcy3lyi',
      defaultProxyLife: '4hr',
      startDelay: '5000',
      actionDelay: '2000',
      maxConcurrent: '5',
      maxRetries: '3',
      cronEnabled: false,
      cronSchedule: '0 9 * * *',
      cronAction: 'start_all',
      backendPort: '3200',
    };
  });

  const update = (key: string, val: string | boolean) => setSettings((s: any) => ({ ...s, [key]: val }));

  const handleSave = () => {
    try { localStorage.setItem('mmb-sites-settings-full', JSON.stringify(settings)); } catch {}
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 py-4 border-b border-gray-800 bg-gray-950/50 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Settings</h1>
            <p className="text-gray-500 text-sm mt-0.5">System configuration for MMB Sites Tool</p>
          </div>
          <button onClick={handleSave}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all
              ${saved
                ? 'bg-green-600/30 border border-green-500/40 text-green-400'
                : 'bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-900/30'}`}>
            {saved ? '✓ Saved!' : <><Save size={15} /> Save Settings</>}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* MoreLogin Config */}
        <Section title="MoreLogin Local API" icon={<Globe size={15} className="text-blue-400" />} note="Local API only — must run on same machine with MoreLogin desktop app">
          <div className="grid grid-cols-1 gap-4">
            <Field label="Base URL" value={settings.moreloginBaseUrl} onChange={v => update('moreloginBaseUrl', v)} mono desc="MoreLogin Local API base address (default: http://127.0.0.1:40000)" />
          </div>

          {/* Security Verification */}
          <div className="mt-4 bg-gray-800 border border-gray-700 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Shield size={14} className="text-yellow-400" />
                <span className="text-white text-sm font-semibold">Security Verification</span>
              </div>
              <ToggleSwitch enabled={settings.moreloginSecurityEnabled} onChange={v => update('moreloginSecurityEnabled', v)} />
            </div>
            <p className="text-gray-500 text-xs mb-3">After enabling, each request must be verified via API Key</p>
            <div className="relative">
              <label className="text-gray-400 text-xs font-medium block mb-1.5">API Key</label>
              <div className="flex items-center gap-2">
                <input
                  type={showApiKey ? 'text' : 'password'}
                  value={settings.moreloginApiKey}
                  onChange={e => update('moreloginApiKey', e.target.value)}
                  placeholder="Enter your MoreLogin API Key"
                  className="flex-1 bg-gray-900 border border-gray-700 text-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-green-600/50 transition-all"
                />
                <button onClick={() => setShowApiKey(!showApiKey)}
                  className="p-2.5 bg-gray-900 border border-gray-700 rounded-xl text-gray-400 hover:text-gray-200 transition-all">
                  {showApiKey ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
            </div>
            <div className="mt-3 bg-yellow-900/20 border border-yellow-600/30 rounded-lg p-2.5 text-xs text-yellow-300">
              🔐 Header: <span className="font-mono">Authorization: Bearer {'<API_KEY>'}</span>
            </div>
          </div>

          <div className="mt-3 bg-blue-900/20 border border-blue-600/30 rounded-xl p-3 text-xs text-blue-300">
            ⚠️ MoreLogin runs on <strong>localhost only</strong> — cannot be deployed remotely. Requires MoreLogin desktop app v2.15.0+.
          </div>
          <div className="mt-3 space-y-1 text-xs text-gray-600 font-mono">
            <div className="text-gray-500 text-xs font-sans font-medium mb-2">Available API Endpoints:</div>
            <div>POST {settings.moreloginBaseUrl}/api/env/start <span className="text-green-500/60">— Start profile</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/close <span className="text-red-500/60">— Stop profile</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/create/quick <span className="text-blue-500/60">— Quick create</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/update <span className="text-yellow-500/60">— Modify profile</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/removeToRecycleBin/batch <span className="text-red-500/60">— Delete profiles</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/page <span className="text-gray-500">— List profiles</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/detail <span className="text-gray-500">— Profile details</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/status <span className="text-gray-500">— Running status</span></div>
            <div>POST {settings.moreloginBaseUrl}/api/env/fingerprint/refresh <span className="text-gray-500">— Refresh fingerprint</span></div>
          </div>
        </Section>

        {/* Smartproxy Config */}
        <Section title="Smartproxy Configuration" icon={<Server size={15} className="text-green-400" />} note="Fixed values — DO NOT change unless you have a different proxy provider">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Server (Fixed)" value={settings.proxyServer} onChange={v => update('proxyServer', v)} disabled />
            <Field label="Port (Fixed)" value={settings.proxyPort} onChange={v => update('proxyPort', v)} disabled />
            <Field label="Password (Fixed)" value={settings.proxyPassword} onChange={v => update('proxyPassword', v)} disabled />
            <Field label="Prefix (Fixed)" value={settings.proxyPrefix} onChange={v => update('proxyPrefix', v)} disabled />
            <div className="col-span-2">
              <label className="text-gray-400 text-xs font-medium block mb-2">Default Proxy Life</label>
              <div className="flex gap-2">
                {['1hr', '2hr', '4hr', '8hr', '24hr'].map(life => (
                  <button key={life} onClick={() => update('defaultProxyLife', life)}
                    className={`px-4 py-2 rounded-xl border text-sm font-medium transition-all
                      ${settings.defaultProxyLife === life
                        ? 'bg-green-600/20 border-green-500/40 text-green-400'
                        : 'bg-gray-800 border-gray-700 text-gray-500 hover:text-gray-300'}`}>
                    {life}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* Automation Settings */}
        <Section title="Automation Settings" icon={<RefreshCw size={15} className="text-yellow-400" />}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start Delay (ms)" value={settings.startDelay} onChange={v => update('startDelay', v)} type="number" desc="Wait between profile starts" />
            <Field label="Action Delay (ms)" value={settings.actionDelay} onChange={v => update('actionDelay', v)} type="number" desc="Delay between actions" />
            <Field label="Max Concurrent Profiles" value={settings.maxConcurrent} onChange={v => update('maxConcurrent', v)} type="number" desc="Run at most N profiles at once" />
            <Field label="Max Retries" value={settings.maxRetries} onChange={v => update('maxRetries', v)} type="number" desc="Job retry attempts before failed" />
          </div>
        </Section>

        {/* Backend */}
        <Section title="Sites Backend Server" icon={<Server size={15} className="text-emerald-400" />}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Backend Port" value={settings.backendPort} onChange={v => update('backendPort', v)} type="number" desc="Sites backend runs on this port (default: 3200)" />
          </div>
          <div className="mt-3 bg-emerald-900/20 border border-emerald-600/30 rounded-xl p-3 text-xs text-emerald-300">
            Backend handles: Worker threads, Playwright CDP, Article reading automation, Scroll behavior
          </div>
          <div className="mt-3 space-y-1 text-xs text-gray-600 font-mono">
            <div className="text-gray-500 text-xs font-sans font-medium mb-2">Backend API Endpoints:</div>
            <div>POST /start <span className="text-green-500/60">— Start reading session</span></div>
            <div>POST /stop <span className="text-red-500/60">— Stop profile worker</span></div>
            <div>GET  /status <span className="text-gray-500">— All worker statuses</span></div>
            <div>GET  /logs <span className="text-gray-500">— Worker logs</span></div>
            <div>POST /stop-all <span className="text-red-500/60">— Stop all workers</span></div>
            <div>POST /api/scheduler/run <span className="text-blue-500/60">— Run schedule</span></div>
            <div>POST /api/manual/batch <span className="text-purple-500/60">— Manual batch command</span></div>
            <div>POST /api/manual/start <span className="text-green-500/60">— Start & connect profiles</span></div>
            <div>GET  /api/analytics <span className="text-cyan-500/60">— Live analytics data</span></div>
          </div>
        </Section>

        {/* Cron Scheduling */}
        <Section title="Cron Scheduling" icon={<Clock size={15} className="text-purple-400" />}>
          <div className="flex items-center gap-3 mb-4">
            <ToggleSwitch enabled={settings.cronEnabled} onChange={v => update('cronEnabled', v)} />
            <span className={`text-sm ${settings.cronEnabled ? 'text-white' : 'text-gray-500'}`}>
              {settings.cronEnabled ? 'Scheduled automation ENABLED' : 'Scheduled automation DISABLED'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Cron Expression" value={settings.cronSchedule} onChange={v => update('cronSchedule', v)}
              desc="e.g., '0 9 * * *' = 9am daily" mono />
            <div>
              <label className="text-gray-400 text-xs font-medium block mb-2">Scheduled Action</label>
              <select value={settings.cronAction} onChange={e => update('cronAction', e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 text-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-gray-500">
                <option value="start_all">Start All Profiles</option>
                <option value="stop_all">Stop All Profiles</option>
                <option value="renew_proxies">Renew All Proxies</option>
                <option value="run_schedule">Run Active Schedules</option>
              </select>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
            {[
              { expr: '0 9 * * *', desc: 'Every day at 9am' },
              { expr: '0 */6 * * *', desc: 'Every 6 hours' },
              { expr: '*/30 * * * *', desc: 'Every 30 minutes' },
            ].map(({ expr, desc }) => (
              <button key={expr} onClick={() => update('cronSchedule', expr)}
                className="bg-gray-800 border border-gray-700 rounded-xl p-2.5 text-left hover:border-gray-600 transition-all">
                <div className="text-purple-400 font-mono text-xs">{expr}</div>
                <div className="text-gray-500 text-xs mt-1">{desc}</div>
              </button>
            ))}
          </div>
        </Section>

        {/* Git Push */}
        <GitPushSection />

        {/* Coming Soon */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-lg">🚀</span>
            <h2 className="text-white font-semibold">Coming Soon</h2>
          </div>
          <p className="text-gray-600 text-xs mb-4">Upcoming integrations and features</p>

          <div className="mb-4">
            <h3 className="text-gray-300 text-sm font-medium mb-2">🌐 Anti-detect Browser Support</h3>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-green-900/20 border border-green-700/30 rounded-xl px-3 py-2.5 flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-green-400 text-xs font-medium">MoreLogin</span>
                <span className="ml-auto text-xs bg-green-800/50 text-green-300 px-2 py-0.5 rounded-full">Active</span>
              </div>
              {['AdsPower', 'GoLogin', 'Multilogin'].map(name => (
                <div key={name} className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  <span className="text-gray-400 text-xs font-medium">{name}</span>
                  <span className="ml-auto text-xs bg-yellow-900/50 text-yellow-400 px-2 py-0.5 rounded-full">Soon</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="text-gray-300 text-sm font-medium mb-2">🤖 CAPTCHA Solver</h3>
            <div className="grid grid-cols-2 gap-2">
              {['2Captcha', 'Anti-Captcha', 'CapSolver', 'hCaptcha Solver'].map(name => (
                <div key={name} className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-yellow-500" />
                  <span className="text-gray-400 text-xs font-medium">{name}</span>
                  <span className="ml-auto text-xs bg-yellow-900/50 text-yellow-400 px-2 py-0.5 rounded-full">Soon</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Helper Components ────────────────────────────────────────────────────────

function Section({ title, icon, note, children }: { title: string; icon: React.ReactNode; note?: string; children: React.ReactNode }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <h2 className="text-white font-semibold">{title}</h2>
      </div>
      {note && <p className="text-gray-600 text-xs mb-4">{note}</p>}
      {!note && <div className="mb-4" />}
      {children}
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', disabled = false, desc, mono }: {
  label: string; value: string; onChange: (v: string) => void;
  type?: string; disabled?: boolean; desc?: string; mono?: boolean;
}) {
  return (
    <div>
      <label className="text-gray-400 text-xs font-medium block mb-1.5">{label}</label>
      {desc && <p className="text-gray-600 text-xs mb-1.5">{desc}</p>}
      <input type={type} value={value} onChange={e => onChange(e.target.value)} disabled={disabled}
        className={`w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-all
          ${mono ? 'font-mono' : ''}
          ${disabled ? 'bg-gray-800/40 border-gray-800 text-gray-600 cursor-not-allowed' : 'bg-gray-800 border-gray-700 text-gray-200 focus:border-green-500'}`} />
    </div>
  );
}

function ToggleSwitch({ enabled, onChange }: { enabled: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!enabled)}
      className={`relative w-11 h-6 rounded-full transition-all duration-200 flex-shrink-0 ${enabled ? 'bg-green-600' : 'bg-gray-700'}`}>
      <div className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-all duration-200 ${enabled ? 'left-6' : 'left-1'}`} />
    </button>
  );
}

function GitPushSection() {
  const [version, setVersion] = useState('');
  const [changelog, setChangelog] = useState('');
  const [pushing, setPushing] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    fetch('/backend-api/api/update/version').then(r => r.json()).then(d => {
      setVersion(d.version || '1.0.0');
    }).catch(() => setVersion('1.0.0'));
  }, []);

  const handlePush = async () => {
    if (!version.trim() || !changelog.trim()) return;
    setPushing(true);
    setResult(null);
    try {
      const res = await fetch('/backend-api/api/update/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version, changelog: changelog.split('\n').filter(l => l.trim()) }),
      });
      const data = await res.json();
      setResult(data);
      if (data.success) setChangelog('');
    } catch (err: any) {
      setResult({ success: false, message: 'Backend not running: ' + err.message });
    }
    setPushing(false);
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">🚀</span>
        <h2 className="text-white font-semibold">Push Update to GitHub</h2>
      </div>
      <p className="text-gray-600 text-xs mb-4">Push code changes to GitHub — dusre laptop pe auto-update dikhega</p>

      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <label className="text-gray-400 text-xs font-medium block mb-1.5">Version Number</label>
          <input type="text" value={version} onChange={e => setVersion(e.target.value)}
            placeholder="1.0.1"
            className="w-full bg-gray-800 border border-gray-700 text-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-green-500" />
        </div>
        <div>
          <label className="text-gray-400 text-xs font-medium block mb-1.5">Current Status</label>
          <div className="bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm text-green-400 font-mono">
            v{version} — Ready
          </div>
        </div>
      </div>

      <div className="mb-4">
        <label className="text-gray-400 text-xs font-medium block mb-1.5">Changelog (one per line)</label>
        <textarea value={changelog} onChange={e => setChangelog(e.target.value)}
          rows={3} placeholder="Fixed sitemap sync&#10;Added new feature&#10;Bug fix for scroll"
          className="w-full bg-gray-800 border border-gray-700 text-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-green-500 resize-none" />
      </div>

      <div className="flex items-center gap-3">
        <button onClick={handlePush} disabled={pushing || !version.trim() || !changelog.trim()}
          className="flex items-center gap-2 bg-green-600 hover:bg-green-500 disabled:opacity-40 text-white px-5 py-2.5 rounded-xl text-sm font-semibold transition-all">
          {pushing ? '⏳ Pushing...' : '🚀 Push to GitHub'}
        </button>
        {result && (
          <span className={`text-xs ${result.success ? 'text-green-400' : 'text-red-400'}`}>
            {result.success ? '✅ ' : '❌ '}{result.message}
          </span>
        )}
      </div>

      <div className="mt-4 bg-gray-800/50 rounded-xl p-3 text-xs text-gray-500 space-y-1">
        <p className="text-gray-400 font-medium">How it works:</p>
        <p>1. Version badhao (e.g., 1.0.0 → 1.0.1)</p>
        <p>2. Changelog likho (kya change kiya)</p>
        <p>3. "Push to GitHub" click karo</p>
        <p>4. Dusre laptop pe tool open karo → "Update Available" dikhega</p>
      </div>
    </div>
  );
}
