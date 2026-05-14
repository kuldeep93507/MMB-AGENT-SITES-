import { useState, useCallback } from 'react';
import type { Site, Article, SyncInterval } from '../types';

function generateId() {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

const STORAGE_KEY = 'mmb-sites-sitestore';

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

// ─── Sitemap Parser ───────────────────────────────────────────────────────────
// Handles: sitemap index, regular sitemap, namespaced sitemap
function parseSitemap(xml: string, siteId: string): Article[] {
  const articles: Article[] = [];

  // Strip XML namespaces so querySelector works reliably
  const cleaned = xml
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/xmlns[^=]*="[^"]*"/g, '')
    .replace(/xmlns[^=]*='[^']*'/g, '')
    .replace(/<(\/?)\w+:/g, '<$1'); // strip namespace prefixes like <sm:loc>

  const parser = new DOMParser();
  const doc = parser.parseFromString(cleaned, 'text/xml');

  // Check for parse error
  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    // Try parsing as HTML fallback
    const htmlDoc = parser.parseFromString(cleaned, 'text/html');
    const locs = htmlDoc.querySelectorAll('loc');
    locs.forEach(loc => extractFromLoc(loc.textContent?.trim() || '', '', articles, siteId));
    return articles;
  }

  // Sitemap index — contains <sitemap> entries pointing to other sitemaps
  // We just extract the child sitemap URLs as "articles" for now
  // (real implementation would fetch each child sitemap)
  const sitemapEntries = doc.querySelectorAll('sitemap loc');
  if (sitemapEntries.length > 0) {
    // It's a sitemap index — return the child sitemap URLs as a note
    // but also try to get any <url> entries
  }

  // Regular sitemap — <url><loc>...</loc></url>
  const urlEntries = doc.querySelectorAll('url');
  urlEntries.forEach(urlEl => {
    const loc = urlEl.querySelector('loc')?.textContent?.trim() || '';
    const lastmod = urlEl.querySelector('lastmod')?.textContent?.trim() || '';
    extractFromLoc(loc, lastmod, articles, siteId);
  });

  // Fallback: if no <url> tags, try raw <loc> tags
  if (articles.length === 0) {
    const locs = doc.querySelectorAll('loc');
    locs.forEach(loc => {
      const url = loc.textContent?.trim() || '';
      extractFromLoc(url, '', articles, siteId);
    });
  }

  return articles;
}

function extractFromLoc(loc: string, lastmod: string, articles: Article[], siteId: string) {
  if (!loc) return;
  // Skip non-article URLs
  if (loc.match(/\.(jpg|jpeg|png|gif|webp|svg|css|js|xml|json|pdf|zip|ico|woff|woff2|ttf|eot)(\?.*)?$/i)) return;
  // Skip homepage (no path or just /)
  try {
    const parsed = new URL(loc);
    const path = parsed.pathname;
    if (path === '/' || path === '') return;

    // Extract title from slug
    const slug = path.split('/').filter(Boolean).pop() || path;
    const title = slug
      .replace(/[-_]/g, ' ')
      .replace(/\.\w+$/, '') // remove extension
      .replace(/\b\w/g, c => c.toUpperCase())
      .trim() || loc;

    articles.push({
      id: generateId(),
      siteId,
      title,
      url: loc,
      publishedAt: lastmod,
      enabled: true,
    });
  } catch {
    // invalid URL, skip
  }
}

// ─── Sitemap Index Fetcher ────────────────────────────────────────────────────
// If sitemap is an index, fetch child sitemaps and merge articles
async function fetchSitemapWithIndex(sitemapUrl: string, siteId: string): Promise<Article[]> {
  const response = await fetch(`/sitemap-fetch?url=${encodeURIComponent(sitemapUrl)}`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const xml = await response.text();

  // Check if it's a sitemap index
  const cleaned = xml
    .replace(/xmlns[^=]*="[^"]*"/g, '')
    .replace(/xmlns[^=]*='[^']*'/g, '')
    .replace(/<(\/?)\w+:/g, '<$1');

  const parser = new DOMParser();
  const doc = parser.parseFromString(cleaned, 'text/xml');
  const childSitemaps = doc.querySelectorAll('sitemap loc');

  if (childSitemaps.length > 0) {
    // It's an index — fetch each child (limit to first 5 to avoid too many requests)
    const childUrls = Array.from(childSitemaps)
      .map(el => el.textContent?.trim() || '')
      .filter(Boolean)
      .slice(0, 5);

    const allArticles: Article[] = [];
    for (const childUrl of childUrls) {
      try {
        const childRes = await fetch(`/sitemap-fetch?url=${encodeURIComponent(childUrl)}`);
        const childXml = await childRes.text();
        const childArticles = parseSitemap(childXml, siteId);
        allArticles.push(...childArticles);
      } catch {
        // skip failed child
      }
    }
    return allArticles;
  }

  // Regular sitemap
  return parseSitemap(xml, siteId);
}

export function useSiteStore() {
  const saved = loadState();
  const [sites, setSites] = useState<Site[]>(saved?.sites || []);
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'error' | 'info' }[]>([]);

  const persist = useCallback((updates: any) => {
    saveState({ sites, ...updates });
  }, [sites]);

  const addToast = useCallback((message: string, type: 'success' | 'error' | 'info') => {
    const id = generateId();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 5000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const addSite = useCallback(async (url: string, sitemapUrl: string, syncInterval: SyncInterval) => {
    const id = generateId();
    const siteName = new URL(url).hostname.replace('www.', '');

    addToast(`Fetching sitemap for ${siteName}...`, 'info');

    let articles: Article[] = [];
    try {
      articles = await fetchSitemapWithIndex(sitemapUrl, id);
      if (articles.length === 0) {
        addToast(`Sitemap fetched but 0 articles found. Check the sitemap URL.`, 'error');
      }
    } catch (err: any) {
      addToast(`Failed to fetch sitemap: ${err.message}`, 'error');
    }

    const site: Site = {
      id,
      name: siteName,
      url,
      feedUrl: sitemapUrl,
      feedType: 'sitemap',
      totalArticles: articles.length,
      enabledArticles: articles.length,
      lastSyncAt: Date.now(),
      syncInterval,
      status: 'active',
      articles,
    };

    setSites(prev => {
      const next = [...prev, site];
      persist({ sites: next });
      return next;
    });
    addToast(`Site added: ${siteName} — ${articles.length} articles found`, articles.length > 0 ? 'success' : 'info');
    return site;
  }, [persist, addToast]);

  const deleteSite = useCallback((id: string) => {
    setSites(prev => {
      const next = prev.filter(s => s.id !== id);
      persist({ sites: next });
      return next;
    });
    addToast('Site deleted', 'info');
  }, [persist, addToast]);

  const syncSite = useCallback(async (id: string) => {
    const site = sites.find(s => s.id === id);
    if (!site) return;

    addToast(`Syncing ${site.name}...`, 'info');
    try {
      const newArticles = await fetchSitemapWithIndex(site.feedUrl, id);

      // Merge — keep existing enabled/disabled state, add new ones
      const existingUrls = new Map(site.articles.map(a => [a.url, a]));
      const merged = [...site.articles];
      let added = 0;
      for (const a of newArticles) {
        if (!existingUrls.has(a.url)) {
          merged.push(a);
          added++;
        }
      }

      setSites(prev => {
        const next = prev.map(s => s.id === id ? {
          ...s,
          articles: merged,
          totalArticles: merged.length,
          enabledArticles: merged.filter(a => a.enabled).length,
          lastSyncAt: Date.now(),
        } : s);
        persist({ sites: next });
        return next;
      });
      addToast(`Synced: ${site.name} — ${merged.length} total (+${added} new)`, 'success');
    } catch (err: any) {
      addToast(`Sync failed for ${site.name}: ${err.message}`, 'error');
    }
  }, [sites, persist, addToast]);

  const syncAllSites = useCallback(async () => {
    for (const site of sites) {
      await syncSite(site.id);
    }
  }, [sites, syncSite]);

  const toggleSite = useCallback((id: string) => {
    setSites(prev => {
      const next = prev.map(s => s.id === id ? { ...s, status: s.status === 'active' ? 'inactive' as const : 'active' as const } : s);
      persist({ sites: next });
      return next;
    });
  }, [persist]);

  const toggleArticle = useCallback((siteId: string, articleId: string) => {
    setSites(prev => {
      const next = prev.map(s => {
        if (s.id !== siteId) return s;
        const articles = s.articles.map(a => a.id === articleId ? { ...a, enabled: !a.enabled } : a);
        return { ...s, articles, enabledArticles: articles.filter(a => a.enabled).length };
      });
      persist({ sites: next });
      return next;
    });
  }, [persist]);

  const enableAllArticles = useCallback((siteId: string) => {
    setSites(prev => {
      const next = prev.map(s => {
        if (s.id !== siteId) return s;
        const articles = s.articles.map(a => ({ ...a, enabled: true }));
        return { ...s, articles, enabledArticles: articles.length };
      });
      persist({ sites: next });
      return next;
    });
  }, [persist]);

  const disableAllArticles = useCallback((siteId: string) => {
    setSites(prev => {
      const next = prev.map(s => {
        if (s.id !== siteId) return s;
        const articles = s.articles.map(a => ({ ...a, enabled: false }));
        return { ...s, articles, enabledArticles: 0 };
      });
      persist({ sites: next });
      return next;
    });
  }, [persist]);

  const getArticles = useCallback((siteId: string) => {
    return sites.find(s => s.id === siteId)?.articles || [];
  }, [sites]);

  const getEnabledArticles = useCallback(() => {
    return sites.filter(s => s.status === 'active').flatMap(s => s.articles.filter(a => a.enabled));
  }, [sites]);

  return {
    sites, toasts,
    addSite, deleteSite, syncSite, syncAllSites, toggleSite,
    toggleArticle, enableAllArticles, disableAllArticles,
    getArticles, getEnabledArticles, dismissToast, addToast,
  };
}
