/**
 * Bounded Self-Repair State Machine (hard cap: MAX_REPAIR_ATTEMPTS = 2).
 * - Never retries auth/policy/approval failures (escalates immediately).
 * - Never silently alters arguments for mutating tools (requires new approvalId + argsHash).
 * - Full deterministic transition history for audit and owner review.
 */

import { MUTATING_BRIDGE_TOOLS } from './cognitive-engine.mjs';
import { canonicalizeJson } from './rebuild-service-client.mjs';

export const MAX_REPAIR_ATTEMPTS = 2;

export function classifyDeviation(outcome) {
  if (outcome?.ok) return 'NONE';
  const code = String(outcome?.code || '').toUpperCase();
  const msg = String(outcome?.message || '').toLowerCase();
  const status = Number(outcome?.status || 0);

  if (
    code === 'UNAUTHORIZED'
    || code === 'FORBIDDEN'
    || code === 'AUTH_MISMATCH'
    || code === 'APPROVAL_REQUIRED'
    || code === 'APPROVAL_INVALID'
    || code === 'APPROVAL_ARGS_MISMATCH'
    || code === 'ARGS_HASH_MISMATCH'
    || code === 'BRIDGE_EXECUTION_LOCKED'
    || status === 401
    || status === 403
    || status === 428
  ) {
    return 'AUTH_OR_POLICY_DENIED';
  }

  if (code === 'DAEMON_TIMEOUT' || code === 'WORKER_TIMEOUT' || status === 504 || msg.includes('timeout')) {
    return 'DAEMON_TIMEOUT';
  }

  if (code === 'TUNNEL_OFFLINE' || code === 'PC_BRIDGE_OFFLINE' || status === 502 || status === 503 || msg.includes('tunnel')) {
    return 'TUNNEL_OFFLINE';
  }

  if (
    code === 'POLICY_OR_EXEC_ERROR'
    && (msg.includes('path') || msg.includes('cwd') || msg.includes('argument'))
  ) {
    return 'ARGS_OR_PATH_ERROR';
  }

  return 'UNKNOWN_FAILURE';
}

function planTargetedRepair(ctx, deviation) {
  const nextArgs = structuredClone(ctx.args);
  let nextTimeoutMs = ctx.timeoutMs;

  if (deviation === 'DAEMON_TIMEOUT') {
    nextTimeoutMs = Math.min(Math.round(ctx.timeoutMs * 1.5), 60_000);
    if (ctx.repairCount === 1 && typeof nextArgs.maxChars === 'number') {
      nextArgs.maxChars = Math.max(2000, Math.floor(nextArgs.maxChars / 2));
    }
    return {
      canRepair: true,
      nextArgs,
      nextTimeoutMs,
      explanation: `Increased timeout to ${nextTimeoutMs} ms after tool timeout.`,
    };
  }

  if (deviation === 'TUNNEL_OFFLINE') {
    if (ctx.nodeStability < 0.45) {
      return {
        canRepair: false,
        nextArgs,
        nextTimeoutMs,
        explanation: `Node stability (${ctx.nodeStability}) is too low for automatic connection retry.`,
      };
    }
    nextTimeoutMs = Math.min(ctx.timeoutMs + 5000, 60_000);
    return {
      canRepair: true,
      nextArgs,
      nextTimeoutMs,
      explanation: `Retrying after transient tunnel drop at stability ${ctx.nodeStability}.`,
    };
  }

  if (deviation === 'ARGS_OR_PATH_ERROR') {
    if ('cwd' in nextArgs) {
      delete nextArgs.cwd;
      return {
        canRepair: true,
        nextArgs,
        nextTimeoutMs,
        explanation: 'Removed invalid working directory (cwd) to fall back to the allowed root.',
      };
    }
    if (typeof nextArgs.path === 'string') {
      const cleaned = nextArgs.path.replace(/^[/\\]+/, '');
      if (cleaned !== nextArgs.path) {
        nextArgs.path = cleaned;
        return {
          canRepair: true,
          nextArgs,
          nextTimeoutMs,
          explanation: 'Normalized leading slash in path to a root-relative path.',
        };
      }
    }
    return {
      canRepair: false,
      nextArgs,
      nextTimeoutMs,
      explanation: 'Path or argument error requires manual input correction.',
    };
  }

  return {
    canRepair: false,
    nextArgs,
    nextTimeoutMs,
    explanation: `Deviation '${deviation}' cannot be safely repaired automatically.`,
  };
}

export function createInitialRunContext({
  traceId,
  deviceId = 'BASTERIX',
  tool,
  args = {},
  timeoutMs = 15_000,
  approvalId = null,
  nodeStability = 0.85,
}) {
  return {
    runId: crypto.randomUUID(),
    traceId: String(traceId || crypto.randomUUID()),
    deviceId,
    tool: String(tool || ''),
    args: structuredClone(args),
    timeoutMs,
    approvalId,
    isMutating: MUTATING_BRIDGE_TOOLS.has(String(tool || '')),
    nodeStability,
    state: 'PLANNED',
    repairCount: 0,
    maxRepairs: MAX_REPAIR_ATTEMPTS,
    history: [],
    lastError: null,
    requiresNewApproval: false,
    proposedRepairArgs: null,
  };
}

export function stepRepairStateMachine(ctx, outcome, nowMs = Date.now()) {
  const attempt = ctx.history.length + 1;
  const deviation = classifyDeviation(outcome);
  const ts = new Date(nowMs).toISOString();

  if (outcome?.ok) {
    ctx.state = 'SUCCEEDED';
    ctx.history.push({
      attempt,
      repairIndex: ctx.repairCount,
      state: 'SUCCEEDED',
      deviation: 'NONE',
      reason: 'Tool completed successfully.',
      tool: ctx.tool,
      args: structuredClone(ctx.args),
      timeoutMs: ctx.timeoutMs,
      timestamp: ts,
    });
    return { ctx, shouldExecuteNext: false };
  }

  ctx.state = 'EVALUATING_DEVIATION';
  ctx.lastError = outcome?.message || `Execution failed (HTTP ${outcome?.status ?? 500}).`;

  if (deviation === 'AUTH_OR_POLICY_DENIED') {
    ctx.state = 'ESCALATED_TO_OWNER';
    ctx.history.push({
      attempt,
      repairIndex: ctx.repairCount,
      state: 'ESCALATED_TO_OWNER',
      deviation,
      reason: `Stopped due to authorization/policy denial: ${ctx.lastError}`,
      tool: ctx.tool,
      args: structuredClone(ctx.args),
      timeoutMs: ctx.timeoutMs,
      timestamp: ts,
    });
    return { ctx, shouldExecuteNext: false };
  }

  if (ctx.repairCount >= ctx.maxRepairs) {
    ctx.state = 'ESCALATED_TO_OWNER';
    ctx.history.push({
      attempt,
      repairIndex: ctx.repairCount,
      state: 'ESCALATED_TO_OWNER',
      deviation,
      reason: `Reached maximum repair attempts (${ctx.maxRepairs}). Last error: ${ctx.lastError}`,
      tool: ctx.tool,
      args: structuredClone(ctx.args),
      timeoutMs: ctx.timeoutMs,
      timestamp: ts,
    });
    return { ctx, shouldExecuteNext: false };
  }

  const plan = planTargetedRepair(ctx, deviation);
  if (!plan.canRepair) {
    ctx.state = 'ESCALATED_TO_OWNER';
    ctx.history.push({
      attempt,
      repairIndex: ctx.repairCount,
      state: 'ESCALATED_TO_OWNER',
      deviation,
      reason: plan.explanation,
      tool: ctx.tool,
      args: structuredClone(ctx.args),
      timeoutMs: ctx.timeoutMs,
      timestamp: ts,
    });
    return { ctx, shouldExecuteNext: false };
  }

  const argsChanged = canonicalizeJson(plan.nextArgs) !== canonicalizeJson(ctx.args);
  if (ctx.isMutating && argsChanged) {
    ctx.repairCount += 1;
    ctx.state = 'ESCALATED_TO_OWNER';
    ctx.requiresNewApproval = true;
    ctx.proposedRepairArgs = plan.nextArgs;
    ctx.history.push({
      attempt,
      repairIndex: ctx.repairCount,
      state: 'ESCALATED_TO_OWNER',
      deviation,
      reason: `Repair modifies arguments of a mutating tool (${plan.explanation}) — requires a new approvalId.`,
      tool: ctx.tool,
      args: structuredClone(plan.nextArgs),
      timeoutMs: plan.nextTimeoutMs,
      timestamp: ts,
    });
    return { ctx, shouldExecuteNext: false };
  }

  ctx.repairCount += 1;
  ctx.args = plan.nextArgs;
  ctx.timeoutMs = plan.nextTimeoutMs;
  ctx.state = 'REPAIRING';
  ctx.history.push({
    attempt,
    repairIndex: ctx.repairCount,
    state: 'REPAIRING',
    deviation,
    reason: plan.explanation,
    tool: ctx.tool,
    args: structuredClone(ctx.args),
    timeoutMs: ctx.timeoutMs,
    timestamp: ts,
  });
  ctx.state = 'EXECUTING';
  return { ctx, shouldExecuteNext: true };
}
