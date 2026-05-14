/**
 * Profile Agent — One agent per MoreLogin profile
 * Playwright CDP — Human-like article reading behavior
 * 
 * FEATURES:
 * 1. Traffic Router: Google Search / Direct URL / Internal Link / Backlink
 * 2. Butter Smooth Scroll: sine wave speed, ad pause, unique per profile
 * 3. Ad Detection: pause on ad viewport (NEVER click)
 * 4. Auto-recovery: retry on fail, skip unavailable
 */

const { chromium } = require('playwright-core');

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// HELPERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function randomDelay(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function humanType(page, text) {
  for (const char of text) {
    await page.keyboard.type(char, { delay: randomDelay(80, 200) });
    if (Math.random() < 0.06) await sleep(randomDelay(200, 600));
  }
  await sleep(randomDelay(300, 700));
}

async function humanMouseMove(page) {
  const x = randomDelay(200, 900);
  const y = randomDelay(150, 500);
  await page.mouse.move(x, y, { steps: randomDelay(8, 20) });
  await sleep(randomDelay(100, 300));
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUTTER SMOOTH SCROLL — Sine wave speed variation
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function butterSmoothScroll(page, durationMs, config = {}) {
  const speedMultiplier = config.scrollSpeed === 'slow' ? 0.7 : config.scrollSpeed === 'fast' ? 1.5 : 1.0;
  const adPauseMin = (config.adPauseDurationMin || 0.5) * 1000;
  const adPauseMax = (config.adPauseDurationMax || 2) * 1000;

  const startTime = Date.now();
  const stepInterval = 50; // 50ms per scroll step
  let totalScrolled = 0;

  while (Date.now() - startTime < durationMs) {
    const elapsed = Date.now() - startTime;
    const progress = elapsed / durationMs; // 0 to 1

    // Sine wave speed: slow at start/end, faster in middle
    const sineSpeed = 0.5 + Math.sin(progress * Math.PI) * 0.8;
    // Add random jitter (unique per step)
    const jitter = 1 + (Math.random() - 0.5) * 0.3;
    // Base scroll amount per step
    const scrollAmount = (3 + Math.random() * 4) * sineSpeed * jitter * speedMultiplier;

    // Scroll
    await page.mouse.wheel(0, scrollAmount).catch(() => {});
    totalScrolled += scrollAmount;
    await sleep(stepInterval + randomDelay(0, 20));

    // Random pause — simulating reading a paragraph (3% chance per step)
    if (Math.random() < 0.03) {
      await sleep(randomDelay(1000, 3500));
    }

    // Ad detection — check every ~2 seconds
    if (Math.random() < 0.02) {
      const hasAd = await page.evaluate(() => {
        const iframes = document.querySelectorAll('iframe[src*="ad"], iframe[id*="ad"], ins.adsbygoogle, div[class*="ad-"]');
        for (const el of iframes) {
          const rect = el.getBoundingClientRect();
          if (rect.top >= 0 && rect.top < window.innerHeight) return true;
        }
        return false;
      }).catch(() => false);

      if (hasAd) {
        // Pause on ad — natural ad impression (NEVER click)
        const pauseTime = randomDelay(adPauseMin, adPauseMax);
        await sleep(pauseTime);
      }
    }

    // Occasional mouse move (natural behavior)
    if (Math.random() < 0.01) {
      await humanMouseMove(page);
    }
  }

  return totalScrolled;
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TRAFFIC ROUTER
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
async function openArticleByTraffic(page, articleUrl, articleTitle, trafficType, siteUrl, backlinkData) {
  switch (trafficType) {
    case 'google':
      // Google Search → find article → click
      await page.goto('https://www.google.com', { waitUntil: 'domcontentloaded', timeout: 20000 });
      await sleep(randomDelay(2000, 4000));
      const googleInput = await page.$('input[name="q"], textarea[name="q"]');
      if (googleInput) {
        await googleInput.click();
        await sleep(randomDelay(300, 800));
        const query = `${articleTitle} site:${new URL(articleUrl).hostname}`;
        await humanType(page, query);
        await sleep(randomDelay(500, 1000));
        await page.keyboard.press('Enter');
        await sleep(randomDelay(3000, 6000));
        // Browse results (human behavior)
        await humanMouseMove(page);
        await sleep(randomDelay(2000, 5000));
        // Find our article in results
        const result = await page.$(`a[href*="${new URL(articleUrl).pathname}"], a[href*="${new URL(articleUrl).hostname}"]`);
        if (result) {
          await humanMouseMove(page);
          await sleep(randomDelay(1000, 2500));
          await result.click();
          await sleep(randomDelay(2000, 4000));
          return true;
        }
        // Fallback: direct navigate
        await page.goto(articleUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
        return true;
      }
      await page.goto(articleUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      return true;

    case 'internal':
      // Go to site homepage → find article → click
      await page.goto(siteUrl || new URL(articleUrl).origin, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await sleep(randomDelay(3000, 6000));
      // Scroll homepage (browsing)
      await page.mouse.wheel(0, randomDelay(200, 500)).catch(() => {});
      await sleep(randomDelay(2000, 5000));
      await page.mouse.wheel(0, randomDelay(100, 300)).catch(() => {});
      await sleep(randomDelay(1500, 3000));
      // Try to find article link
      const articleLink = await page.$(`a[href*="${new URL(articleUrl).pathname}"]`);
      if (articleLink) {
        await humanMouseMove(page);
        await sleep(randomDelay(1000, 2000));
        await articleLink.click();
        await sleep(randomDelay(2000, 4000));
        return true;
      }
      // Fallback: direct
      await page.goto(articleUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      return true;

    case 'backlink':
      // Open external page → find blog link → click
      if (backlinkData?.sourceUrl) {
        await page.goto(backlinkData.sourceUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await sleep(randomDelay(5000, 12000));
        await humanMouseMove(page);
        await page.mouse.wheel(0, randomDelay(200, 400)).catch(() => {});
        await sleep(randomDelay(3000, 6000));
        // Find blog link
        const blogLink = await page.$(`a[href*="${new URL(articleUrl).hostname}"]`);
        if (blogLink) {
          await humanMouseMove(page);
          await sleep(randomDelay(1000, 2500));
          await blogLink.click();
          await sleep(randomDelay(2000, 4000));
          return true;
        }
      }
      // Fallback: direct
      await page.goto(articleUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      return true;

    case 'random':
      const methods = ['google', 'direct', 'internal'];
      if (backlinkData?.sourceUrl) methods.push('backlink');
      const picked = methods[Math.floor(Math.random() * methods.length)];
      return await openArticleByTraffic(page, articleUrl, articleTitle, picked, siteUrl, backlinkData);

    case 'direct':
    default:
      await page.goto(articleUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await sleep(randomDelay(1000, 3000));
      return true;
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PROFILE AGENT CLASS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
class ProfileAgent {
  constructor(profileId, profileName, debugPort, options = {}) {
    this.profileId = profileId;
    this.profileName = profileName;
    this.debugPort = debugPort;
    this.browser = null;
    this.context = null;
    this.status = 'idle';
    this.currentArticle = null;
    this.options = options;
    this.logs = [];
    this.retryCount = 0;
    this.maxRetries = 3;
    this.articlesRead = 0;
    this.totalDwellTime = 0;
  }

  log(level, message) {
    const entry = { time: new Date().toISOString(), level, message, profileId: this.profileId };
    this.logs.push(entry);
    if (this.logs.length > 50) this.logs = this.logs.slice(-50);
    console.log(`[${this.profileName}] [${level}] ${message}`);
    return entry;
  }

  async connect() {
    this.status = 'connecting';
    this.log('info', `Connecting to CDP at http://127.0.0.1:${this.debugPort}...`);
    try {
      this.browser = await chromium.connectOverCDP(`http://127.0.0.1:${this.debugPort}`);
      this.context = this.browser.contexts()[0];
      if (!this.context) this.context = await this.browser.newContext();
      this.status = 'connected';
      this.log('success', `Connected! CDP port: ${this.debugPort}`);
      return true;
    } catch (err) {
      this.status = 'error';
      this.log('error', `CDP connection failed: ${err.message}`);
      return false;
    }
  }

  async readArticle(articleUrl, articleTitle, config = {}) {
    if (!this.context) { this.log('error', 'No browser context'); return false; }

    this.currentArticle = articleTitle;
    this.status = 'navigating';
    const trafficType = config.trafficPreference || 'random';
    this.log('info', `[${trafficType}] Opening: "${articleTitle}"`);

    let page;
    try {
      page = await this.context.newPage();

      // Start delay (unique per profile)
      const startDelay = randomDelay((config.startDelayMin || 5) * 1000, (config.startDelayMax || 30) * 1000);
      await sleep(startDelay);

      // Navigate using traffic router
      const opened = await openArticleByTraffic(page, articleUrl, articleTitle, trafficType, config.siteUrl);
      if (!opened) {
        this.log('error', `Could not open: "${articleTitle}"`);
        await page.close().catch(() => {});
        if (this.retryCount < this.maxRetries) {
          this.retryCount++;
          this.log('warn', `Retrying (${this.retryCount}/${this.maxRetries})...`);
          await sleep(randomDelay(3000, 8000));
          return await this.readArticle(articleUrl, articleTitle, { ...config, trafficPreference: 'direct' });
        }
        return false;
      }

      this.retryCount = 0;
      this.status = 'reading';
      this.log('info', `Reading: "${articleTitle}"`);

      // Calculate read time (random between min-max)
      const readTimeMin = (config.readTimeMin || 30) * 1000;
      const readTimeMax = (config.readTimeMax || 300) * 1000;
      const readTime = randomDelay(readTimeMin, readTimeMax);

      // Wait for page to render
      await sleep(randomDelay(1000, 2000));

      // BUTTER SMOOTH SCROLL — the main reading behavior
      await butterSmoothScroll(page, readTime, config);

      // Maybe scroll up slightly at end (re-reading something)
      if (Math.random() < 0.3) {
        await page.mouse.wheel(0, -randomDelay(100, 300)).catch(() => {});
        await sleep(randomDelay(1000, 3000));
      }

      const dwellSeconds = Math.round(readTime / 1000);
      this.articlesRead++;
      this.totalDwellTime += dwellSeconds;

      this.log('success', `Finished: "${articleTitle}" (${dwellSeconds}s dwell, ${trafficType})`);
      await page.close();
      return { dwellTime: dwellSeconds, trafficSource: trafficType };
    } catch (err) {
      this.log('error', `Error reading "${articleTitle}": ${err.message}`);
      if (page) await page.close().catch(() => {});
      if (this.retryCount < this.maxRetries) {
        this.retryCount++;
        this.log('warn', `Auto-recovery (${this.retryCount}/${this.maxRetries})...`);
        await sleep(randomDelay(5000, 10000));
        return await this.readArticle(articleUrl, articleTitle, config);
      }
      return false;
    }
  }

  async runSession(articles, config = {}) {
    this.status = 'running';
    this.log('info', `Session starting: ${articles.length} articles`);
    const articleDelay = config.articleDelay || 30;
    const results = [];

    for (let i = 0; i < articles.length; i++) {
      const article = articles[i];
      this.log('info', `[${i + 1}/${articles.length}] ${article.title}`);

      const result = await this.readArticle(article.url, article.title, config);
      results.push({ article, result });

      // Delay between articles
      if (i < articles.length - 1) {
        const delay = randomDelay(articleDelay * 700, articleDelay * 1300);
        this.log('info', `Waiting ${Math.round(delay / 1000)}s before next...`);
        await sleep(delay);
      }
    }

    this.status = 'completed';
    this.log('success', `Session done: ${this.articlesRead} articles, ${this.totalDwellTime}s total dwell`);
    return results;
  }

  async disconnect() {
    if (this.browser) { await this.browser.close().catch(() => {}); this.browser = null; this.context = null; }
    this.status = 'disconnected';
    this.log('info', 'Agent disconnected');
  }

  getStatus() {
    return {
      profileId: this.profileId,
      profileName: this.profileName,
      status: this.status,
      currentArticle: this.currentArticle,
      articlesRead: this.articlesRead,
      totalDwellTime: this.totalDwellTime,
      logs: this.logs.slice(-20),
    };
  }
}

module.exports = { ProfileAgent };
