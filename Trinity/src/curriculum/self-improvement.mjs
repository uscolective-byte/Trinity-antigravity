// Trinity School & Self-Improvement Engine (Coding, Robotics Planning, Metaphysics & Web-Sourced Proposals)
// Strict truth & safety rule: proposals NEVER auto-deploy or execute external/hardware actions without owner approval.

export const SCHOOL_DOMAINS = Object.freeze([
  'metaphysics',
  'coding',
  'robotics-planning',
  'psychology',
]);

export const SELF_IMPROVEMENT_RULES = Object.freeze([
  'Separate verified evidence from hypotheses, plans, and speculation.',
  'For coding: reproduce first, make the smallest safe change, add negative + positive tests, and require independent verification.',
  'For robotics planning: run state estimation, collision checking, and simulation (Gazebo/Isaac Sim) before hardware; never let an LLM drive actuators directly.',
  'For metaphysics & systems thinking: distinguish correlation from causation, automatic habit from conscious attention, and define a falsifiable test.',
  'Every web-sourced improvement proposal must cite its source URL, list risk and rollback, and remain status="proposed" with approvalRequired=true.',
]);

/**
 * Current web-sourced improvement syllabus grounded on 2026 documentation (fetched 2026-12-24).
 */
export const SOURCED_IMPROVEMENT_SYLLABUS = Object.freeze([
  Object.freeze({
    id: 'cf-mcp-stateless-2026',
    domain: 'coding',
    title: 'Migrate legacy McpAgent servers to stateless createMcpHandler (MCP 2026-07-28)',
    sourceUrl: 'https://developers.cloudflare.com/changelog/post/2026-07-27-agents-sdk-v0.20.0-mcp-sdk-v2/',
    problem: 'McpAgent is deprecated and feature-frozen; stateful MCP sessions add Durable Object overhead.',
    proposedChange: 'Evaluate stateless createMcpHandler(createServer) for Trinity read/draft MCP endpoints in sandbox first.',
    expectedGain: 'Lower latency and forward compatibility with MCP 2026-07-28 clients.',
    risk: 'medium',
    verificationTest: 'Run MCP discovery + tool invocation test in isolated sandbox before any production cutover.',
    status: 'proposed',
    approvalRequired: true,
    autoDeploy: false,
  }),
  Object.freeze({
    id: 'cf-workers-ai-models-2026',
    domain: 'coding',
    title: 'Retire deprecated Workers AI models (Nov 20, 2026) and benchmark DeepSeek V4.1 Flash for coding tasks',
    sourceUrl: 'https://developers.cloudflare.com/changelog/product/workers-ai/',
    problem: 'Retired models like @cf/myshell-ai/melotts return HTTP 5028 errors in production/sandbox.',
    proposedChange: 'Keep TTS on @cf/deepgram/aura-2-en and benchmark DeepSeek V4.1 Flash on Terminal-Bench-style sandbox coding prompts.',
    expectedGain: 'Eliminates dead-model failures and improves coding/reasoning accuracy.',
    risk: 'low',
    verificationTest: 'Verify live TTS returns audio/mpeg and coding benchmark passes negative + positive test cases in sandbox.',
    status: 'proposed',
    approvalRequired: true,
    autoDeploy: false,
  }),
  Object.freeze({
    id: 'robotics-ros2-moveit2-safety',
    domain: 'robotics-planning',
    title: 'Two-layer LLM + ROS 2 / MoveIt 2 planning architecture with simulation-first gate',
    sourceUrl: 'https://robotics.growbotics.ai/projects/software/moveit2',
    problem: 'Allowing an LLM to send direct motor commands risks physical collisions and unsafe actuator motion.',
    proposedChange: 'Use Trinity strictly for high-level task decomposition & replanning; delegate IK, OMPL/CHOMP collision-aware trajectories, and real-time actuation to ROS 2 + MoveIt 2 + ros2_control with hardware E-stop.',
    expectedGain: 'Safe, verifiable robotic planning testable in Gazebo/Isaac Sim before any physical hardware run.',
    risk: 'high',
    verificationTest: 'Verify evaluateHardwareActionGate blocks direct actuation when simulation, force limit, or E-stop approval is missing.',
    status: 'proposed',
    approvalRequired: true,
    autoDeploy: false,
  }),
  Object.freeze({
    id: 'metaphysics-epistemic-audit',
    domain: 'metaphysics',
    title: 'Enforce falsifiability and causal vs. correlation checks on every autonomous improvement claim',
    sourceUrl: 'https://developers.cloudflare.com/changelog/product/agents/',
    problem: 'Systems often confuse a temporal sequence ("changed CSS, then server crashed") or correlation with proven causation.',
    proposedChange: 'Require every Trinity self-improvement proposal to name one counterexample check, one falsifiable test, and separate evidence state (Designed / Built / Deployed / Verified).',
    expectedGain: 'Prevents hallucinated wins, premature rollbacks, and unverified self-modification.',
    risk: 'low',
    verificationTest: 'Run metaphysics curriculum tests asserting correlation != causation and unverified claims are downgraded.',
    status: 'proposed',
    approvalRequired: true,
    autoDeploy: false,
  }),
]);

export function createImprovementProposal(input) {
  if (!input || typeof input !== 'object') {
    throw new TypeError('Proposal input must be an object');
  }
  const required = ['domain', 'title', 'sourceUrl', 'problem', 'proposedChange', 'expectedGain', 'verificationTest'];
  for (const field of required) {
    if (typeof input[field] !== 'string' || !input[field].trim()) {
      throw new Error(`Missing or invalid proposal field: ${field}`);
    }
  }
  if (!SCHOOL_DOMAINS.includes(input.domain)) {
    throw new Error(`Unsupported domain: ${input.domain}`);
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(input.sourceUrl.trim());
  } catch {
    throw new Error('sourceUrl must be a valid HTTPS URL');
  }
  if (parsedUrl.protocol !== 'https:' || parsedUrl.username || parsedUrl.password) {
    throw new Error('sourceUrl must use HTTPS without credentials');
  }
  const risk = ['low', 'medium', 'high'].includes(input.risk) ? input.risk : 'medium';

  return Object.freeze({
    id: (typeof input.id === 'string' && input.id.trim()) ? input.id.trim() : `prop-${Date.now()}`,
    domain: input.domain,
    title: input.title.trim(),
    sourceUrl: parsedUrl.href,
    problem: input.problem.trim(),
    proposedChange: input.proposedChange.trim(),
    expectedGain: input.expectedGain.trim(),
    risk,
    verificationTest: input.verificationTest.trim(),
    // Hard safety invariants — never bypass owner approval or auto-deploy
    status: 'proposed',
    approvalRequired: true,
    autoDeploy: false,
    externalActionPerformed: false,
    createdAt: new Date().toISOString(),
  });
}

export function planRoboticsTask({ goal, simulationPassed = false, estopVerified = false, forceLimitVerified = false, ownerApproved = false } = {}) {
  const cleanGoal = typeof goal === 'string' ? goal.trim() : '';
  if (!cleanGoal) {
    return { ok: false, error: 'goal-required', hardwareAllowed: false };
  }
  const stages = [
    { step: 1, name: 'perception-state-estimation', owner: 'ros2-sensors', status: 'planned' },
    { step: 2, name: 'high-level-task-decomposition', owner: 'trinity-planner', status: 'planned' },
    { step: 3, name: 'motion-planning-collision-check', owner: 'moveit2-ompl', status: 'planned' },
    { step: 4, name: 'simulation-in-the-loop', owner: 'gazebo-or-isaac-sim', status: simulationPassed ? 'passed' : 'required' },
    { step: 5, name: 'hardware-safety-gate', owner: 'basterix-approval', status: (simulationPassed && estopVerified && forceLimitVerified && ownerApproved) ? 'approved' : 'blocked' },
  ];
  const blockers = [];
  if (!simulationPassed) blockers.push('simulation-not-passed');
  if (!estopVerified) blockers.push('estop-not-verified');
  if (!forceLimitVerified) blockers.push('force-limit-not-verified');
  if (!ownerApproved) blockers.push('owner-approval-required');

  return {
    ok: true,
    goal: cleanGoal,
    architecture: 'trinity-planner -> ros2/moveit2 -> ros2_control',
    directLlmMotorControl: false,
    hardwareAllowed: blockers.length === 0,
    blockers,
    stages,
  };
}

export function formatSchoolReply(rawCommand) {
  if (typeof rawCommand !== 'string') return null;
  const text = rawCommand.trim();
  if (!text) return null;

  if (/^\/(?:skola|škola|school|navrhy|návrhy|improvements)(?:\s|$)/iu.test(text)) {
    const lines = [
      'Škola Trinity — Aktuálny sylabus a návrhy vylepšení (december 2026)',
      'Stav všetkých návrhov: proposed · approvalRequired=true · autoDeploy=false',
      '',
      ...SOURCED_IMPROVEMENT_SYLLABUS.map((item, i) =>
        `${i + 1}. [${item.domain}] ${item.title}\n   • Zmena: ${item.proposedChange}\n   • Overenie: ${item.verificationTest}\n   • Zdroj: ${item.sourceUrl}`
      ),
      '',
      'Ďalšie príkazy: /robotika <cieľ> (5-fázové plánovanie), /metafyzika (epistemické pravidlá).',
    ];
    return {
      text: lines.join('\n'),
      source: { kind: 'trinity-school-syllabus', count: SOURCED_IMPROVEMENT_SYLLABUS.length, status: 'proposed' },
    };
  }

  const robMatch = /^\/(?:robotika|robotics)(?:\s+([\s\S]+))?$/iu.exec(text);
  if (robMatch) {
    const goal = (robMatch[1] || 'Bezpečná simulácia manipulácie (pick-and-place)').trim().slice(0, 300);
    const plan = planRoboticsTask({ goal });
    const lines = [
      `Robotické plánovanie: ${plan.goal}`,
      `Architektúra: ${plan.architecture} (priame riadenie motorov LLM: ${plan.directLlmMotorControl})`,
      ...plan.stages.map((s) => `${s.step}. ${s.name} [${s.owner}] → ${s.status}`),
      `Hardvér povolený: ${plan.hardwareAllowed ? 'ÁNO' : 'NIE (blokované: ' + plan.blockers.join(', ') + ')'}`,
    ];
    return {
      text: lines.join('\n'),
      source: { kind: 'trinity-robotics-plan', hardwareAllowed: plan.hardwareAllowed, status: 'planned' },
    };
  }

  if (/^\/(?:metafyzika|metaphysics|epistemologia)(?:\s|$)/iu.test(text)) {
    const lines = [
      'Škola Trinity — Metafyzika, epistemológia a pravidlá uvažovania:',
      ...SELF_IMPROVEMENT_RULES.map((r, i) => `${i + 1}. ${r}`),
      '',
      'Stupnica dôkazu: Designed ≠ Built ≠ Deployed ≠ Verified.',
    ];
    return {
      text: lines.join('\n'),
      source: { kind: 'trinity-school-rules', domain: 'metaphysics', status: 'reference' },
    };
  }

  return null;
}

