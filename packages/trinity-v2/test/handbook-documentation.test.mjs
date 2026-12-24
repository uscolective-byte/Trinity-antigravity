import test from 'node:test';
import assert from 'node:assert/strict';
import { getHandbook, getHandbookContext } from '../src/lib/rebuild-knowledge.mjs';

test('runtime handbook aligns with current domain roles and evidence limits', () => {
  const owner = getHandbook('access-portal');
  const generated = getHandbook('access-training');
  assert.equal(owner.revision, 'trinity-handbook-7');
  assert.match(owner.title, /vývoj a riadenie/);
  assert.match(generated.title, /Vytvárané weby/);
  assert.match(generated.sections.find(s => s.id === 'environment').text, /apex nie je overený/);
  const context = getHandbookContext('access-portal');
  assert.match(context, /USC retest 23\.12\.2026/);
  assert.match(context, /nie vlastný systém z nuly/);
  assert.match(context, /Sedemdňový plán je zrušený/);
  assert.match(context, /jedna záloha/);
});
