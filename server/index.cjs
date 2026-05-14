/**
 * MMB-AGENT Sites Backend Server
 * - Manages profile agents (one per MoreLogin profile)
 * - Connects to MoreLogin API to start/stop profiles
 * - Uses Playwright CDP for browser automation
 * - Human-like article reading behavior
 */

const express = require('express');
const cors = require('cors');
const http = require('http');
const { ProfileAgent } = require('./agent.cjs');
const { Orchestrator } = require('./orchestrator.cjs');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3200;
const MORELOGIN_BASE = 'http://127.0.0.1:40000';
const MORELOGIN_API_KEY = '0df5ef07ccfd376ba7461deab39c040f6f80db8fc5829bfd';

const activeAgents = new Map();
const orchestrator = new Orchestrator();
const runningSchedules = new Map();

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MORELOGIN API HELPER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function moreloginRequest(endpoint, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const options = {
      hostname: '127.0.0.1',
      port: 40000,
      path: endpoint,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': MORELOGIN_API_KEY,
        'Content-Length': Buffer.byteLength(payload),
      },
      timeout: 60000,
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch { resolve({ code: -1, msg: 'Invalid JSON response' }); }
      });
    });
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HEALTH & STATUS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.get('/health', (req, res) => {
  res.json({ status: 'ok', tool: 'MMB Agent Sites', agents: activeAgents.size, uptime: process.uptime() });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', agents: activeAgents.size, schedules: runningSchedules.size });
});

app.get('/status', (req, res) => {
  const status = {};
  for (const [id, agent] of activeAgents) {
    status[id] = agent.getStatus();
  }
  res.json(status);
});

app.get('/logs', (req, res) => {
  res.json(orchestrator.getLogs());
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// START/STOP WORKERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.post('/start', (req, res) => {
  const { profileId, envId, articles, settings } = req.body;
  if (!profileId || !articles || articles.length === 0) {
    return res.status(400).json({ error: 'profileId and articles required' });
  }
  try {
    orchestrator.startWorker(profileId, envId, articles, settings);
    res.json({ success: true, message: `Worker started for profile ${profileId}` });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/stop', (req, res) => {
  const { profileId } = req.body;
  if (!profileId) return res.status(400).json({ error: 'profileId required' });
  orchestrator.stopWorker(profileId);
  res.json({ success: true, message: `Worker stopped for profile ${profileId}` });
});

app.post('/stop-all', (req, res) => {
  orchestrator.stopAll();
  for (const [id, agent] of activeAgents) {
    agent.disconnect().catch(() => {});
    activeAgents.delete(id);
  }
  res.json({ success: true, message: 'All workers stopped' });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANALYTICS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const analyticsData = {
  totalReads: 0,
  totalDwellTime: 0,
  totalSessions: 0,
  adImpressions: 0,
  perProfile: {},
  recentActivity: [],
};

app.get('/api/analytics', (req, res) => {
  res.json(analyticsData);
});

app.post('/api/analytics/track', (req, res) => {
  const { profileId, action, value } = req.body;
  if (!profileId || !action) return res.status(400).json({ error: 'profileId and action required' });

  if (!analyticsData.perProfile[profileId]) {
    analyticsData.perProfile[profileId] = { reads: 0, dwellTime: 0, comments: 0 };
  }
  const p = analyticsData.perProfile[profileId];

  switch (action) {
    case 'read': analyticsData.totalReads++; p.reads++; break;
    case 'dwellTime': analyticsData.totalDwellTime += (value || 0); p.dwellTime += (value || 0); break;
    case 'session': analyticsData.totalSessions++; break;
    case 'adImpression': analyticsData.adImpressions++; break;
    case 'comment': p.comments++; break;
  }

  analyticsData.recentActivity.push({ profileId, action, value, time: Date.now() });
  if (analyticsData.recentActivity.length > 50) analyticsData.recentActivity = analyticsData.recentActivity.slice(-50);
  res.json({ success: true });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SCHEDULER RUN
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.post('/api/scheduler/run', async (req, res) => {
  const schedule = req.body;
  if (!schedule) return res.status(400).json({ error: 'Schedule data required' });

  const scheduleId = schedule.id || Date.now().toString();
  console.log(`\n━━━ Starting Schedule: ${schedule.name || 'Unnamed'} ━━━`);

  runningSchedules.set(scheduleId, { schedule, status: 'running', startedAt: Date.now() });

  // Start agents for each profile
  const profiles = schedule.selectedProfiles || schedule.assignments?.map(a => a.profileId) || [];
  console.log(`Profiles: ${profiles.length}`);

  for (let i = 0; i < profiles.length; i++) {
    const profileId = profiles[i];
    const delay = randomDelay((schedule.profileDelayMin || 5) * 1000, (schedule.profileDelayMax || 30) * 1000);

    setTimeout(async () => {
      try {
        let debugPort = null;
        const statusRes = await moreloginRequest('/api/env/status', { envId: profileId });
        if (statusRes.code === 0 && statusRes.data?.status === 'running' && statusRes.data?.debugPort) {
          debugPort = statusRes.data.debugPort;
        } else {
          const startRes = await moreloginRequest('/api/env/start', { envId: profileId });
          if (startRes.code === 0 && startRes.data?.debugPort) {
            debugPort = startRes.data.debugPort;
          } else {
            await sleep(8000);
            const retry = await moreloginRequest('/api/env/status', { envId: profileId });
            if (retry.code === 0 && retry.data?.debugPort) debugPort = retry.data.debugPort;
          }
        }

        if (debugPort) {
          const agent = new ProfileAgent(profileId, `Sites-${profileId.slice(-4)}`, debugPort);
          activeAgents.set(profileId, agent);
          const connected = await agent.connect();
          if (connected) {
            // Get articles for this profile
            const articles = getArticlesForProfile(profileId, schedule);
            if (articles.length > 0) {
              await agent.runSession(articles, {
                trafficPreference: schedule.trafficSource || 'random',
                articleDelay: schedule.articleDelayMin || 30,
                readTimeMin: 30,
                readTimeMax: 300,
              });
              analyticsData.totalSessions++;
            }
          }
          await agent.disconnect();
          activeAgents.delete(profileId);
        }
      } catch (err) {
        console.error(`[Schedule] Profile ${profileId} error: ${err.message}`);
      }
    }, delay * i);
  }

  res.json({ success: true, scheduleId, message: `Schedule started with ${profiles.length} profiles` });
});

app.post('/api/schedule/run', async (req, res) => {
  // Alias for /api/scheduler/run
  const schedule = req.body?.schedule || req.body;
  req.body = schedule;
  return app._router.handle({ ...req, url: '/api/scheduler/run', body: schedule }, res, () => {});
});

// Get articles for a profile from schedule
function getArticlesForProfile(profileId, schedule) {
  // From assignments (Article Shuffle)
  if (schedule.assignments) {
    const assignment = schedule.assignments.find(a => a.profileId === profileId);
    if (assignment) return assignment.articles || [];
  }
  // From perProfile (Backlinks)
  if (schedule.perProfile) {
    const pp = schedule.perProfile.find(p => p.profileId === profileId);
    if (pp && pp.backlinks) {
      return pp.backlinks.map(b => ({ url: b.targetArticleUrl || b.sourceUrl, title: b.targetArticleUrl || 'Backlink' }));
    }
  }
  return [];
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// MANUAL CONTROL
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.post('/api/manual/start', async (req, res) => {
  const { profileIds } = req.body;
  if (!profileIds || !Array.isArray(profileIds)) return res.status(400).json({ error: 'profileIds required' });

  const results = [];
  for (const profileId of profileIds) {
    try {
      let debugPort = null;
      const statusRes = await moreloginRequest('/api/env/status', { envId: profileId });
      if (statusRes.code === 0 && statusRes.data?.status === 'running' && statusRes.data?.debugPort) {
        debugPort = statusRes.data.debugPort;
      } else {
        const startRes = await moreloginRequest('/api/env/start', { envId: profileId });
        if (startRes.code === 0 && startRes.data?.debugPort) {
          debugPort = startRes.data.debugPort;
        } else {
          await sleep(8000);
          const retry = await moreloginRequest('/api/env/status', { envId: profileId });
          if (retry.code === 0 && retry.data?.debugPort) debugPort = retry.data.debugPort;
        }
      }

      if (debugPort) {
        const agent = new ProfileAgent(profileId, `Manual-${profileId.slice(-4)}`, debugPort);
        await agent.connect();
        activeAgents.set(profileId, agent);
        results.push({ profileId, status: 'connected', debugPort });
      } else {
        results.push({ profileId, status: 'failed', error: 'No debug port' });
      }
    } catch (err) {
      results.push({ profileId, status: 'failed', error: err.message });
    }
  }
  res.json({ success: true, results });
});

app.post('/api/manual/batch', async (req, res) => {
  const { profileIds, command, params } = req.body;
  if (!profileIds || !command) return res.status(400).json({ error: 'profileIds and command required' });

  const results = [];
  for (const profileId of profileIds) {
    const agent = activeAgents.get(profileId);
    if (!agent || !agent.context) {
      results.push({ profileId, status: 'not_connected' });
      continue;
    }

    try {
      const pages = agent.context.pages();
      const page = pages[pages.length - 1];
      if (!page) { results.push({ profileId, status: 'no_page' }); continue; }

      const stagger = Math.floor(Math.random() * 2000) + 500;
      await sleep(stagger);

      switch (command) {
        case 'scrollDown': {
          const amount = Math.floor(Math.random() * 300) + 200;
          const steps = Math.floor(Math.random() * 8) + 5;
          for (let s = 0; s < steps; s++) {
            await page.mouse.wheel(0, amount / steps + (Math.random() * 10 - 5));
            await sleep(randomDelay(30, 70));
          }
          results.push({ profileId, status: 'ok', action: `scrolled down ${amount}px` });
          break;
        }
        case 'scrollUp': {
          const amount = Math.floor(Math.random() * 300) + 200;
          const steps = Math.floor(Math.random() * 8) + 5;
          for (let s = 0; s < steps; s++) {
            await page.mouse.wheel(0, -(amount / steps + (Math.random() * 10 - 5)));
            await sleep(randomDelay(30, 70));
          }
          results.push({ profileId, status: 'ok', action: `scrolled up ${amount}px` });
          break;
        }
        case 'navigate': {
          const url = params?.url;
          if (url) {
            await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
            results.push({ profileId, status: 'ok', action: `navigated to ${url}` });
          } else {
            results.push({ profileId, status: 'no_url' });
          }
          break;
        }
        case 'readArticle': {
          const url = params?.url;
          if (url) {
            await agent.readArticle(url, 'Manual Read', { trafficPreference: 'direct', readTimeMin: 30, readTimeMax: 120 });
            results.push({ profileId, status: 'ok', action: 'reading article' });
          } else {
            results.push({ profileId, status: 'no_url' });
          }
          break;
        }
        case 'stopReading': {
          results.push({ profileId, status: 'ok', action: 'stopped' });
          break;
        }
        case 'openHomepage': {
          const homepageUrl = params?.url || 'https://google.com';
          await page.goto(homepageUrl, { waitUntil: 'domcontentloaded', timeout: 15000 });
          results.push({ profileId, status: 'ok', action: 'homepage opened' });
          break;
        }
        case 'googleSearch': {
          await page.goto('https://google.com', { waitUntil: 'domcontentloaded', timeout: 15000 });
          results.push({ profileId, status: 'ok', action: 'Google opened' });
          break;
        }
        case 'goBack': {
          await page.goBack().catch(() => {});
          results.push({ profileId, status: 'ok', action: 'went back' });
          break;
        }
        case 'refresh': {
          await page.reload().catch(() => {});
          results.push({ profileId, status: 'ok', action: 'refreshed' });
          break;
        }
        case 'scrollToBottom': {
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
          results.push({ profileId, status: 'ok', action: 'scrolled to bottom' });
          break;
        }
        case 'arrangeWindows': {
          try {
            const allAgents = [...activeAgents.values()];
            const total = allAgents.length;
            const cols = Math.ceil(Math.sqrt(total));
            const winW = Math.floor(1920 / cols);
            const winH = Math.floor(1080 / Math.ceil(total / cols));
            const idx = allAgents.findIndex(a => a.profileId === profileId);
            const x = (idx % cols) * winW;
            const y = Math.floor(idx / cols) * winH;
            const cdpSession = await page.context().newCDPSession(page);
            const { windowId } = await cdpSession.send('Browser.getWindowForTarget');
            await cdpSession.send('Browser.setWindowBounds', { windowId, bounds: { left: x, top: y, width: winW, height: winH, windowState: 'normal' } });
            results.push({ profileId, status: 'ok', action: `arranged at ${x},${y}` });
          } catch (err) {
            results.push({ profileId, status: 'error', error: err.message });
          }
          break;
        }
        default:
          results.push({ profileId, status: 'unknown_command' });
      }
    } catch (err) {
      results.push({ profileId, status: 'error', error: err.message });
    }
  }
  res.json({ success: true, results });
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GIT UPDATE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.get('/api/update/version', (req, res) => {
  const path = require('path');
  try {
    const versionFile = require('fs').readFileSync(path.resolve(__dirname, '..', '..', 'version.json'), 'utf8');
    res.json(JSON.parse(versionFile));
  } catch {
    res.json({ version: '1.0.0', lastUpdate: '', changelog: [] });
  }
});

app.post('/api/update/push', async (req, res) => {
  const { execSync } = require('child_process');
  const fs = require('fs');
  const path = require('path');
  const projectDir = path.resolve(__dirname, '..', '..');
  const { version, changelog } = req.body;

  if (!version || !changelog) return res.status(400).json({ success: false, message: 'version and changelog required' });

  try {
    const versionData = { version, lastUpdate: new Date().toISOString().split('T')[0], changelog };
    fs.writeFileSync(path.join(projectDir, 'version.json'), JSON.stringify(versionData, null, 2));
    execSync('git add -A', { cwd: projectDir, encoding: 'utf8' });
    const safeVersion = version.replace(/[^a-zA-Z0-9._-]/g, '');
    const safeChangelog = changelog.slice(0, 3).map(c => c.replace(/["`$\\]/g, '')).join(', ');
    const commitMsg = `v${safeVersion}: ${safeChangelog}`;
    execSync(`git commit -m "${commitMsg}"`, { cwd: projectDir, encoding: 'utf8' });
    execSync('git push', { cwd: projectDir, encoding: 'utf8', timeout: 30000 });
    res.json({ success: true, message: `v${version} pushed to GitHub!` });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

app.post('/api/update/run', async (req, res) => {
  const { execSync } = require('child_process');
  const path = require('path');
  const projectDir = path.resolve(__dirname, '..', '..');
  try {
    execSync('git pull', { cwd: projectDir, encoding: 'utf8', timeout: 30000 });
    execSync('npm install', { cwd: projectDir, encoding: 'utf8', timeout: 60000 });
    let newVersion = '1.0.0';
    try { newVersion = JSON.parse(require('fs').readFileSync(path.join(projectDir, 'version.json'), 'utf8')).version; } catch {}
    res.json({ success: true, message: 'Update complete!', newVersion });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function randomDelay(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// START SERVER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
app.listen(PORT, () => {
  console.log(`\n🌐 MMB-AGENT Sites Backend running on http://localhost:${PORT}`);
  console.log(`   MoreLogin API: ${MORELOGIN_BASE}`);
  console.log(`   Playwright CDP: Ready`);
  console.log(`   Endpoints:`);
  console.log(`     GET  /health`);
  console.log(`     GET  /api/analytics`);
  console.log(`     POST /api/scheduler/run`);
  console.log(`     POST /api/manual/start`);
  console.log(`     POST /api/manual/batch`);
  console.log(`     POST /api/update/push`);
  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`);
});
