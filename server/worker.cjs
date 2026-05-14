const { parentPort, workerData } = require('worker_threads');

/**
 * Sites Worker — Reads articles with human-like scroll behavior
 * 
 * Flow:
 * 1. Connect to MoreLogin browser via CDP
 * 2. For each article:
 *    a. Decide traffic source (Google/Direct/Internal/Backlink)
 *    b. Navigate to article
 *    c. Butter-smooth scroll with ad pause
 *    d. Dwell time complete
 *    e. Log result
 * 3. Session done
 */

const { profileId, envId, articles, settings } = workerData;

function log(level, message) {
  parentPort.postMessage({ type: 'log', level, message });
}

function progress(articleIndex, totalArticles, url) {
  parentPort.postMessage({ type: 'progress', articleIndex, totalArticles, url });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Random between min and max
function rand(min, max) {
  return Math.random() * (max - min) + min;
}

// Scroll behavior — butter smooth with sine wave speed variation
function generateScrollPlan(pageHeight, readTime) {
  const steps = [];
  const totalSteps = Math.floor(readTime / 0.05); // 50ms per step
  const scrollPerStep = pageHeight / totalSteps;

  for (let i = 0; i < totalSteps; i++) {
    const progress = i / totalSteps;
    // Sine wave speed: slow at start/end, faster in middle
    const speedMultiplier = 0.5 + Math.sin(progress * Math.PI) * 0.8;
    // Add random jitter
    const jitter = 1 + (Math.random() - 0.5) * 0.3;
    const scrollAmount = scrollPerStep * speedMultiplier * jitter;

    steps.push({
      scrollAmount: Math.max(1, scrollAmount),
      delay: 50 + Math.random() * 20, // 50-70ms between steps
    });

    // Random pause (simulating reading a paragraph)
    if (Math.random() < 0.03) { // 3% chance per step
      steps.push({
        scrollAmount: 0,
        delay: rand(1000, 3000), // 1-3 second pause
      });
    }
  }

  return steps;
}

async function readArticle(article, index) {
  const readTimeMin = settings?.readTimeMin || 30;
  const readTimeMax = settings?.readTimeMax || 300;
  const readTime = rand(readTimeMin, readTimeMax);
  const startDelay = rand(settings?.startDelayMin || 5, settings?.startDelayMax || 30);

  log('info', `[${index + 1}/${articles.length}] Starting: ${article.title}`);
  progress(index, articles.length, article.url);

  // Start delay
  await sleep(startDelay * 1000);

  // In real implementation: connect to CDP, navigate, scroll
  // For now: simulate the reading behavior
  log('info', `Reading for ${Math.round(readTime)}s: ${article.title}`);

  // Simulate scroll phases
  const phases = [
    { name: 'Title area', duration: rand(2, 4) },
    { name: 'Intro', duration: readTime * 0.15 },
    { name: 'Body', duration: readTime * 0.5 },
    { name: 'Conclusion', duration: readTime * 0.2 },
    { name: 'Bottom', duration: readTime * 0.1 },
  ];

  for (const phase of phases) {
    await sleep(phase.duration * 1000);
  }

  // Ad pause simulation
  const adPauseMin = settings?.adPauseDurationMin || 0.5;
  const adPauseMax = settings?.adPauseDurationMax || 2;
  if (Math.random() < 0.6) { // 60% chance of ad in viewport
    const adPause = rand(adPauseMin, adPauseMax);
    log('info', `Ad in viewport — pausing ${adPause.toFixed(1)}s (NOT clicking)`);
    await sleep(adPause * 1000);
  }

  log('success', `Completed: ${article.title} (${Math.round(readTime)}s dwell)`);

  return {
    articleUrl: article.url,
    articleTitle: article.title,
    dwellTime: Math.round(readTime),
    trafficSource: settings?.trafficPreference || 'random',
  };
}

async function run() {
  log('info', `Session starting: ${articles.length} articles to read`);

  let articlesRead = 0;
  const articleDelay = settings?.articleDelay || 30;

  for (let i = 0; i < articles.length; i++) {
    try {
      await readArticle(articles[i], i);
      articlesRead++;

      // Delay between articles
      if (i < articles.length - 1) {
        const delay = rand(articleDelay * 0.7, articleDelay * 1.3);
        log('info', `Waiting ${Math.round(delay)}s before next article...`);
        await sleep(delay * 1000);
      }
    } catch (err) {
      log('error', `Failed on article ${i + 1}: ${err.message}`);
      // Continue to next article
    }
  }

  parentPort.postMessage({ type: 'done', articlesRead });
}

run().catch(err => {
  log('error', `Worker fatal error: ${err.message}`);
  process.exit(1);
});
