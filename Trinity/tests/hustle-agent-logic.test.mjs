import assert from 'node:assert/strict';
import test from 'node:test';
import { directoryEvidence, prepareDirectoryBatch } from '../src/hustle-agent-logic.js';

const row = { name: 'Fixture Business', websiteListed: false, sourceUrl: 'https://www.openstreetmap.org/node/42' };

test('directory claims never turn absence of a listing into confirmed absence', () => {
  assert.deepEqual(directoryEvidence(row), {
    source_url: row.sourceUrl,
    website_status: 'not_listed_in_directory',
    checked_directly: false,
    next_step: 'verify_website_and_business_before_contact'
  });
});

test('conflicting duplicate evidence cannot hide a website tag or pass an unsafe link', () => {
  const batch = prepareDirectoryBatch([row, { ...row, websiteListed: true, website: 'javascript:alert(1)' }], { includeDetails: true });
  assert.equal(batch.businesses.length, 1);
  assert.equal(batch.businesses[0].websiteListed, true);
  assert.equal(batch.businesses[0].website, null);
  assert.equal(batch.evidence.duplicate_records, 1);
});
