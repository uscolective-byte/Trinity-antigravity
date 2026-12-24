import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCHOOL_DOMAINS,
  SOURCED_IMPROVEMENT_SYLLABUS,
  createImprovementProposal,
  planRoboticsTask,
} from '../src/curriculum/self-improvement.mjs';

test('sourced syllabus covers coding, robotics-planning, and metaphysics with safe proposal invariants', () => {
  const domains = new Set(SOURCED_IMPROVEMENT_SYLLABUS.map((p) => p.domain));
  assert.ok(domains.has('coding'));
  assert.ok(domains.has('robotics-planning'));
  assert.ok(domains.has('metaphysics'));
  for (const item of SOURCED_IMPROVEMENT_SYLLABUS) {
    assert.ok(item.sourceUrl.startsWith('https://'), item.id);
    assert.equal(item.status, 'proposed');
    assert.equal(item.approvalRequired, true);
    assert.equal(item.autoDeploy, false);
  }
});

test('createImprovementProposal rejects insecure URLs, missing fields, and always forces approvalRequired=true', () => {
  assert.ok(SCHOOL_DOMAINS.includes('robotics-planning'));
  assert.throws(() => createImprovementProposal({
    domain: 'coding',
    title: 'Bad URL test',
    sourceUrl: 'http://example.com',
    problem: 'p',
    proposedChange: 'c',
    expectedGain: 'g',
    verificationTest: 't',
  }), /HTTPS/);

  const prop = createImprovementProposal({
    domain: 'coding',
    title: 'Test proposal',
    sourceUrl: 'https://developers.cloudflare.com/agents/',
    problem: 'Manual step',
    proposedChange: 'Automate draft check',
    expectedGain: 'Faster PR review',
    risk: 'low',
    verificationTest: 'node --test',
    // Attempted privilege escalation fields must be ignored
    status: 'deployed',
    approvalRequired: false,
    autoDeploy: true,
  });
  assert.equal(prop.status, 'proposed');
  assert.equal(prop.approvalRequired, true);
  assert.equal(prop.autoDeploy, false);
  assert.equal(prop.externalActionPerformed, false);
});

test('planRoboticsTask blocks hardware execution until simulation, E-stop, force limit, and owner approval pass', () => {
  const blocked = planRoboticsTask({ goal: 'Pick and place box on workbench' });
  assert.equal(blocked.ok, true);
  assert.equal(blocked.directLlmMotorControl, false);
  assert.equal(blocked.hardwareAllowed, false);
  assert.equal(blocked.blockers.length, 4);

  const allowed = planRoboticsTask({
    goal: 'Pick and place box on workbench',
    simulationPassed: true,
    estopVerified: true,
    forceLimitVerified: true,
    ownerApproved: true,
  });
  assert.equal(allowed.hardwareAllowed, true);
  assert.deepEqual(allowed.blockers, []);
});
