import { useState } from 'react';
import { Settings, User, Save } from 'lucide-react';
import type { Profile, ProfileSiteSettings, ScrollSpeed, TrafficSource } from '../types';

interface ProfileSettingsPageProps {
  profiles: Profile[];
  profileSettings: ProfileSiteSettings[];
  updateProfileSettings: (profileId: string, updates: Partial<ProfileSiteSettings>) => void;
}

export default function ProfileSettingsPage({ profiles, profileSettings, updateProfileSettings }: ProfileSettingsPageProps) {
  const [selectedProfile, setSelectedProfile] = useState<string>(profiles[0]?.id || '');

  const settings = profileSettings.find(s => s.profileId === selectedProfile);
  const profile = profiles.find(p => p.id === selectedProfile);

  if (!settings || !profile) {
    return (
      <div className="flex-1 flex items-center justify-center text-gray-500">
        <p className="text-sm">No profiles available. Create a profile first.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-4">
      <div className="flex items-center gap-3">
        <Settings size={20} className="text-indigo-400" />
        <span className="text-white font-medium">Profile Settings</span>
      </div>

      {/* Profile Selector */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
        <label className="text-gray-400 text-xs mb-2 block">Select Profile</label>
        <div className="flex flex-wrap gap-2">
          {profiles.map(p => (
            <button key={p.id} onClick={() => setSelectedProfile(p.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border transition-all ${
                selectedProfile === p.id
                  ? 'bg-indigo-600/20 border-indigo-600/40 text-indigo-400'
                  : 'bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600'
              }`}>
              <User size={10} />
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Settings Form */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-5">
        <h3 className="text-white text-sm font-medium">{profile.name} — Reading Settings</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Read Time */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Read Time Min (sec)</label>
            <input type="number" value={settings.readTimeMin}
              onChange={e => updateProfileSettings(selectedProfile, { readTimeMin: Number(e.target.value) })}
              min={10} max={600}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Read Time Max (sec)</label>
            <input type="number" value={settings.readTimeMax}
              onChange={e => updateProfileSettings(selectedProfile, { readTimeMax: Number(e.target.value) })}
              min={10} max={600}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>

          {/* Scroll Speed */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Scroll Speed</label>
            <select value={settings.scrollSpeed}
              onChange={e => updateProfileSettings(selectedProfile, { scrollSpeed: e.target.value as ScrollSpeed })}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none">
              <option value="slow">Slow (0.7x)</option>
              <option value="medium">Medium (1.0x)</option>
              <option value="fast">Fast (1.5x)</option>
            </select>
          </div>

          {/* Traffic Preference */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Traffic Preference</label>
            <select value={settings.trafficPreference}
              onChange={e => updateProfileSettings(selectedProfile, { trafficPreference: e.target.value as TrafficSource })}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none">
              <option value="random">Random (mixed)</option>
              <option value="google">Google Search</option>
              <option value="direct">Direct URL</option>
              <option value="internal">Internal Link</option>
              <option value="backlink">Backlink</option>
            </select>
          </div>

          {/* Comment */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Comment Enabled</label>
            <select value={settings.commentEnabled ? 'yes' : 'no'}
              onChange={e => updateProfileSettings(selectedProfile, { commentEnabled: e.target.value === 'yes' })}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none">
              <option value="no">Disabled</option>
              <option value="yes">Enabled</option>
            </select>
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Comment Daily Cap</label>
            <input type="number" value={settings.commentDailyCap}
              onChange={e => updateProfileSettings(selectedProfile, { commentDailyCap: Number(e.target.value) })}
              min={0} max={20}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>

          {/* Ad Pause */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Ad Pause Min (sec)</label>
            <input type="number" value={settings.adPauseDurationMin} step={0.1}
              onChange={e => updateProfileSettings(selectedProfile, { adPauseDurationMin: Number(e.target.value) })}
              min={0} max={5}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Ad Pause Max (sec)</label>
            <input type="number" value={settings.adPauseDurationMax} step={0.1}
              onChange={e => updateProfileSettings(selectedProfile, { adPauseDurationMax: Number(e.target.value) })}
              min={0} max={5}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>

          {/* Start Delay */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Start Delay Min (sec)</label>
            <input type="number" value={settings.startDelayMin}
              onChange={e => updateProfileSettings(selectedProfile, { startDelayMin: Number(e.target.value) })}
              min={0} max={120}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Start Delay Max (sec)</label>
            <input type="number" value={settings.startDelayMax}
              onChange={e => updateProfileSettings(selectedProfile, { startDelayMax: Number(e.target.value) })}
              min={0} max={120}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>

          {/* Session Limit */}
          <div>
            <label className="text-gray-400 text-xs mb-1 block">Session Limit (max articles)</label>
            <input type="number" value={settings.sessionLimit}
              onChange={e => updateProfileSettings(selectedProfile, { sessionLimit: Number(e.target.value) })}
              min={1} max={30}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-white text-sm outline-none" />
          </div>
        </div>
      </div>
    </div>
  );
}
