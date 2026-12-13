const OSM_RECORD = /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/([1-9][0-9]{0,15})$/;
const LIMIT = 25;

export const HUSTLE_AGENT_CONTRACT = 'hustle-evidence-v1';

function boundedText(value, length) {
  return typeof value === 'string' ? value.trim().slice(0, length) || null : null;
}

function safeWebsite(value) {
  const text = boundedText(value, 300);
  if (!text) return null;
  try {
    const url = new URL(text);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? text : null;
  } catch {
    return null;
  }
}

export function prepareDirectoryBatch(rows, { includeDetails = false } = {}) {
  const records = new Map();
  let rejected = 0;
  let duplicates = 0;
  for (const row of rows.slice(0, LIMIT)) {
    const name = boundedText(row?.name, 120);
    const sourceUrl = row?.sourceUrl;
    if (!name || name.length < 2 || typeof sourceUrl !== 'string' || !OSM_RECORD.test(sourceUrl) ||
        typeof row?.websiteListed !== 'boolean') {
      rejected += 1;
      continue;
    }
    if (records.has(sourceUrl)) {
      duplicates += 1;
      // Conflicting records must not turn a listed website into a missing one.
      if (row.websiteListed && !records.get(sourceUrl).websiteListed) {
        records.get(sourceUrl).websiteListed = true;
        if (includeDetails) records.get(sourceUrl).website = safeWebsite(row.website);
      }
      continue;
    }
    const website = safeWebsite(row.website);
    const cleaned = { name, websiteListed: row.websiteListed || Boolean(website), sourceUrl };
    if (includeDetails) Object.assign(cleaned, {
      website,
      email: boundedText(row.email, 160),
      phone: boundedText(row.phone, 60),
      city: boundedText(row.city, 80),
      address: boundedText(row.address, 145)
    });
    records.set(sourceUrl, cleaned);
  }
  const businesses = [...records.values()].sort((a, b) => Number(a.websiteListed) - Number(b.websiteListed));
  return {
    businesses,
    evidence: {
      contract: HUSTLE_AGENT_CONTRACT,
      source_kind: 'openstreetmap_listing',
      identity_verified: false,
      website_status_verified: false,
      reviewed_records: Math.min(rows.length, LIMIT),
      rejected_records: rejected,
      duplicate_records: duplicates,
      input_truncated: rows.length > LIMIT
    }
  };
}

export function directoryEvidence(business) {
  return {
    source_url: business.sourceUrl,
    website_status: business.websiteListed ? 'listed_in_directory' : 'not_listed_in_directory',
    checked_directly: false,
    next_step: 'verify_website_and_business_before_contact'
  };
}

export function draftHandoff(result) {
  return {
    contract: HUSTLE_AGENT_CONTRACT,
    stages: [
      { agent: 'planner', status: 'scope_selected' },
      { agent: 'draft_writer', status: result.generation_status },
      { agent: 'reviewer', status: 'owner_review_required' }
    ],
    approval_required: true,
    external_action_performed: false
  };
}
