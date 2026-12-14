/**
 * Harmonized Master Orchestration Pipeline for Trinity Rebuild.
 * Connects:
 * 1. Commercial Root Owner vs Tenant quota enforcement (D1 atomic credits)
 * 2. Node stability preflight (Kalman filter + heartbeat freshness)
 * 3. Mandatory owner approval gate (approvalId + argsHash) for mutating tools
 * 4. Bounded self-repair state machine (hard cap: 2 repairs, zero auth bypass)
 * 5. Margin-aware AI routing via HMAC-signed internal Service Bindings
 */

import { evaluateNodePreflight, MUTATING_BRIDGE_TOOLS } from './cognitive-engine.mjs';
import { ROOT_OWNER_IDS } from './commercial-crypto.mjs';
import { deductCreditsAndRecordUsage } from './d1-commerce.mjs';
import { createInitialRunContext, stepRepairStateMachine } from './repair-state-machine.mjs';
import { callBoundWorker } from './rebuild-service-client.mjs';

export async function executeMasterPipeline(env, req) {
  const startedAt = typeof env?.__NOW_MS === 'number' ? env.__NOW_MS : Date.now();
  const traceId = String(req?.traceId || crypto.randomUUID());
  const callerId = String(req?.callerId || '').trim();
  const isOwner = ROOT_OWNER_IDS.has(callerId);
  const role = isOwner ? 'owner' : 'member';
  const scopes = Array.isArray(req?.scopes) ? req.scopes.map(String) : [];
  const tenantId = isOwner ? 'owner-basterix' : String(req?.tenantId || '').trim();
  const deviceId = String(req?.deviceId || 'BASTERIX');
  const secret = env?.INTERNAL_SIGNING_SECRET;

  const baseCtx = {
    traceId,
    callerId,
    role,
    scopes,
    approvalId: req?.approvalId ?? null,
    hopDepth: 0,
  };

  // Phase 1: Tool execution path (strictly isolates PC tools from Tenant callers)
  if (req?.explicitToolCall) {
    const toolId = String(req.explicitToolCall.tool || '').trim();
    const toolArgs = req.explicitToolCall.args && typeof req.explicitToolCall.args === 'object'
      ? req.explicitToolCall.args
      : {};
    const isPcTool = toolId.startsWith('pc.');
    const isMutating = MUTATING_BRIDGE_TOOLS.has(toolId);

    if (!isOwner && isPcTool) {
      return {
        ok: false,
        stage: 'ESCALATED_TO_OWNER',
        traceId,
        reason: 'Tenant accounts cannot access the Root Owner local PC node.',
        metrics: { durationMs: 0, creditsCharged: 0, repairAttempts: 0 },
      };
    }

    // Check D1 credits for non-owner automation steps before executing tool
    let creditsCharged = 0;
    if (!isOwner && env?.DB) {
      const charge = await deductCreditsAndRecordUsage(env.DB, {
        tenantId,
        subscriptionId: req.subscriptionId ?? null,
        traceId,
        callerId,
        productType: 'automation_step',
        creditsToCharge: 2,
        nowMs: env.__NOW_MS,
      });
      if (!charge.ok) {
        return {
          ok: false,
          stage: 'BLOCKED_BILLING',
          traceId,
          reason: charge.message || 'Insufficient tenant credits.',
          metrics: { durationMs: 0, creditsCharged: 0, repairAttempts: 0 },
        };
      }
      creditsCharged = charge.creditsCharged;
    }

    // Kalman preflight guard for PC tools
    if (isPcTool) {
      const preflight = evaluateNodePreflight({
        heartbeat: req.nodeHeartbeat ?? null,
        nodeState: req.nodeKalmanState ?? null,
        tool: toolId,
        nowMs: startedAt,
      });
      if (!preflight.canStart) {
        return {
          ok: false,
          stage: 'DEFERRED_NODE_UNSTABLE',
          traceId,
          reason: preflight.reason,
          preflight,
          metrics: { durationMs: 0, creditsCharged, repairAttempts: 0 },
        };
      }
    }

    // Mutating tools without an approvalId create a pending proposal via PROFILE_SERVICE
    if (isMutating && !req.approvalId) {
      const proposeRes = await callBoundWorker(
        env?.PROFILE_SERVICE,
        '/internal/execute',
        {
          action: 'propose_approval',
          input: {
            toolId,
            args: toolArgs,
            reason: `Master pipeline proposal for ${toolId}`,
          },
        },
        baseCtx,
        { secret, nowMs: env?.__NOW_MS },
      );
      return {
        ok: Boolean(proposeRes.ok),
        stage: 'AWAITING_OWNER_APPROVAL',
        traceId,
        approvalTicket: proposeRes.data ?? null,
        reason: proposeRes.ok
          ? 'Mutating tool requires explicit owner approval (approvalId + argsHash).'
          : (proposeRes.message || 'Failed to create approval proposal.'),
        metrics: { durationMs: 0, creditsCharged, repairAttempts: 0 },
      };
    }

    // Bounded self-repair loop (hard cap: 2 repairs)
    let runCtx = createInitialRunContext({
      traceId,
      deviceId,
      tool: toolId,
      args: toolArgs,
      timeoutMs: req.explicitToolCall.timeoutMs ?? 15_000,
      approvalId: req.approvalId ?? null,
      nodeStability: req.nodeKalmanState?.stabilityScore ?? 0.9,
    });
    runCtx.state = 'EXECUTING';

    for (;;) {
      const execRes = await callBoundWorker(
        env?.TOOLS_SERVICE,
        '/internal/execute',
        {
          action: 'invoke_tool',
          input: {
            toolId: runCtx.tool,
            args: runCtx.args,
            approvalId: runCtx.approvalId,
          },
        },
        baseCtx,
        { secret, timeoutMs: runCtx.timeoutMs, nowMs: env?.__NOW_MS },
      );

      const step = stepRepairStateMachine(runCtx, {
        ok: Boolean(execRes.ok),
        status: execRes.httpStatus ?? (execRes.ok ? 200 : 500),
        code: execRes.code,
        message: execRes.message,
        result: execRes.data,
      }, env?.__NOW_MS);
      runCtx = step.ctx;

      if (runCtx.state === 'SUCCEEDED') {
        return {
          ok: true,
          stage: 'COMPLETED_TOOL',
          traceId,
          data: execRes.data,
          runContext: runCtx,
          metrics: { durationMs: 0, creditsCharged, repairAttempts: runCtx.repairCount },
        };
      }

      if (!step.shouldExecuteNext) {
        return {
          ok: false,
          stage: 'ESCALATED_TO_OWNER',
          traceId,
          reason: runCtx.lastError || 'Tool execution escalated to owner.',
          runContext: runCtx,
          metrics: { durationMs: 0, creditsCharged, repairAttempts: runCtx.repairCount },
        };
      }
    }
  }

  // Phase 2: Margin-aware AI routing path
  const aiRes = await callBoundWorker(
    env?.AI_SERVICE,
    '/internal/execute',
    {
      action: 'route_ai',
      input: {
        tenantId,
        subscriptionId: req?.subscriptionId ?? null,
        prompt: req?.intent ?? '',
        systemPrompt: req?.systemPrompt ?? '',
        preferredTier: req?.preferredTier ?? (isOwner ? 'auto' : 'fast'),
        allowedModels: req?.allowedModels ?? null,
      },
    },
    baseCtx,
    { secret, nowMs: env?.__NOW_MS },
  );

  if (!aiRes.ok) {
    const isBilling = aiRes.httpStatus === 402 || aiRes.code === 'QUOTA_EXCEEDED' || aiRes.code === 'SUBSCRIPTION_INACTIVE';
    return {
      ok: false,
      stage: isBilling ? 'BLOCKED_BILLING' : 'ESCALATED_TO_OWNER',
      traceId,
      reason: aiRes.message || 'AI routing failed.',
      metrics: { durationMs: 0, creditsCharged: 0, repairAttempts: 0 },
    };
  }

  return {
    ok: true,
    stage: 'COMPLETED_AI',
    traceId,
    data: aiRes.data,
    metrics: {
      durationMs: 0,
      creditsCharged: aiRes.data?.billing?.creditsCharged ?? 0,
      repairAttempts: 0,
    },
  };
}
