// Configuration evidence only. No raw binding, credential, email or provider response crosses the boundary.
export function connectionEvidence(env = {}) {
  const has = name => typeof env[name] === 'string' && env[name].trim().length > 0;
  const service = name => typeof env[name]?.fetch === 'function';
  const checked = [
    ['GitHub', has('TRINITY_GITHUB_TOKEN') || has('GITHUB_TOKEN') || has('TRINITY_GITHUB_ISSUES_TOKEN') || has('TRINITY_GITHUB_DRAFT_TOKEN')],
    ['Workers AI', typeof env.AI?.run === 'function'],
    ['Browser workspace', !!env.BROWSER || service('TRINITY_BROWSER')],
    ['Gemini', has('GEMINI_API_KEY') || service('TRINITY_MASTER_GOOGLE')],
    ['OpenAI', has('OPENAI_API_KEY')],
    ['Anthropic', has('ANTHROPIC_API_KEY') || has('ANTHROPIC_KEY')],
    ['Vercel', has('VERCEL_TOKEN')],
    ['Firecrawl', has('FIRECRAWL_API_KEY') || has('TRINITY_FIRECRAWL_KEY') || has('firecrawl')],
    ['Copilot Studio', has('COPILOT_STUDIO_SECRET')],
    ['PC Bridge', has('TRINITY_GATEWAY_KEY')],
  ];
  return Object.freeze(Object.fromEntries(checked));
}
export function connectionState(evidence, name) {
  const value = evidence && Object.hasOwn(evidence, name) ? evidence[name] : undefined;
  return value === true ? 'configured-unverified' : value === false ? 'not-configured-in-checked-bindings' : 'not-checked';
}

// Navigation handoff only. Never fetch this URL on the server or reuse any account session.
export function navigationTarget(raw) {
  if (typeof raw !== 'string' || raw.length > 1024 || !/^https:\/\//i.test(raw) || /[\s\\]/u.test(raw) || raw.includes('?') || raw.includes('#') || raw.includes('@')) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.search || u.hash) return null;
    const host = u.hostname.toLowerCase();
    if (!/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/u.test(host) ||
        /(?:^|\.)(?:localhost|local|internal|test|invalid|example|onion|lan|home)$/u.test(host)) return null;
    return u.href;
  } catch { return null; }
}
