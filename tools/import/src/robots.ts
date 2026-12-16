/**
 * robots.txt: the importer obeys it. When it cannot be read, the importer does
 * not crawl pages (it fails closed).
 */
export interface RobotsRules {
  allows(path: string): boolean;
  /** Seconds, or null. */
  crawlDelay: number | null;
  sitemaps: string[];
}

interface Rule {
  allow: boolean;
  pattern: string;
}

function toRegExp(pattern: string): RegExp {
  const anchored = pattern.endsWith('$');
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const escaped = body.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}${anchored ? '$' : ''}`);
}

/** Parses the group for `*`. The longest matching rule wins, Allow wins a tie. */
export function parseRobots(text: string): RobotsRules {
  const rules: Rule[] = [];
  const sitemaps: string[] = [];
  let crawlDelay: number | null = null;
  let inStarGroup = false;
  let groupHasAgents = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const colon = line.indexOf(':');
    if (colon < 0) continue;
    const field = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (field === 'sitemap') {
      sitemaps.push(value);
    } else if (field === 'user-agent') {
      if (!groupHasAgents) inStarGroup = false;
      groupHasAgents = true;
      if (value === '*') inStarGroup = true;
    } else {
      groupHasAgents = false;
      if (!inStarGroup) continue;
      if (field === 'disallow') {
        if (value) rules.push({ allow: false, pattern: value });
      } else if (field === 'allow') {
        if (value) rules.push({ allow: true, pattern: value });
      } else if (field === 'crawl-delay') {
        const n = Number(value);
        if (Number.isFinite(n) && n >= 0) crawlDelay = n;
      }
    }
  }
  const compiled = rules.map((rule) => ({
    ...rule,
    regex: toRegExp(rule.pattern),
    length: rule.pattern.length,
  }));
  return {
    crawlDelay,
    sitemaps,
    allows(path: string): boolean {
      let best: (typeof compiled)[number] | null = null;
      for (const rule of compiled) {
        if (!rule.regex.test(path)) continue;
        if (!best || rule.length > best.length || (rule.length === best.length && rule.allow))
          best = rule;
      }
      return best ? best.allow : true;
    },
  };
}
