/**
 * Worker: trinity-tools
 * Cluster: identity-tools-bridges
 * Responsibility: Central typed tool router.
 * - Strictly isolates cloud tools from PC Bridge tools (an offline PC Bridge never disables cloud tools).
 * - Enforces per-tool scopes and mandatory one-time owner approval (via PROFILE_SERVICE) for mutating tools.
 * - Appends audit records (via AUDIT_SERVICE when bound) and returns verified execution receipts only.
 */

import { callBoundWorker, computeArgsHash } from '../lib/service-client.mjs';
import { getToolDefinition, listToolsByDomain, TOOL_CATALOG } from '../lib/tool-catalog.mjs';
import { createWorker, WorkerDomainError } from '../lib/worker-runtime.mjs';

const WORKER_TO_BINDING = Object.freeze({
  'trinity-health': 'HEALTH_SERVICE',
  'trinity-audit': 'AUDIT_SERVICE',
  'trinityguardiantruthverifierworker': 'TRUTH_VERIFIER_SERVICE',
  'trinity-profile': 'PROFILE_SERVICE',
  'trinity-knowledge': 'KNOWLEDGE_SERVICE',
  'trinity-memory': 'MEMORY_SERVICE',
  'trinity-skills': 'SKILLS_SERVICE',
  'trinity-browser': 'BROWSER_SERVICE',
  'trinity-agent-researcher': 'RESEARCHER_SERVICE',
  'trinity-integrations': 'INTEGRATIONS_SERVICE',
  'small-pine-596d': 'MEDIA_SERVICE',
  'trinity-bridge': 'BRIDGE_SERVICE',
  'aura_planner': 'AURA_PLANNER',
  'aura_architect': 'AURA_ARCHITECT',
  'aura_analyzer': 'AURA_ANALYZER',
  'aura_codegen': 'AURA_CODEGEN',
  'aura_tester': 'AURA_TESTER',
  'aura_sentinel': 'AURA_SENTINEL',
  'trinity-hustle-scout': 'HUSTLE_SCOUT_SERVICE',
  'trinity-hustle': 'HUSTLE_SERVICE',
  'trinity-hustle-comms-production': 'HUSTLE_COMMS_SERVICE',
  'trinity-treasury': 'TREASURY_SERVICE',
  'jericho123': 'JERICHO_SERVICE',
});

async function recordAudit(env, ctx, event, outcome, receiptId, metadata) {
  if (!env?.AUDIT_SERVICE || typeof env.AUDIT_SERVICE.fetch !== 'function') return;
  await callBoundWorker(
    env.AUDIT_SERVICE,
    '/internal/execute',
    {
      action: 'append',
      input: { event, outcome, receiptId, metadata },
    },
    {
      ...ctx,
      scopes: [...new Set([...ctx.scopes, 'audit:write'])],
    },
    { secret: env.INTERNAL_SIGNING_SECRET, nowMs: env.__NOW_MS },
  );
}

export function createToolsWorker() {
  return createWorker({
    name: 'trinity-tools',
    cluster: 'identity-tools-bridges',
    version: '1.0.0',
    actions: {
      list_tools: {
        requiredScopes: ['tools:invoke'],
        mutating: false,
        handler({ input, env }) {
          const tools = listToolsByDomain(input.domain);
          return {
            total: TOOL_CATALOG.length,
            filtered: tools.length,
            tools: tools.map((t) => {
              const bindingName = WORKER_TO_BINDING[t.worker] ?? null;
              return {
                ...t,
                bindingConfigured: Boolean(bindingName && typeof env?.[bindingName]?.fetch === 'function'),
              };
            }),
          };
        },
      },

      invoke_tool: {
        requiredScopes: ['tools:invoke'],
        mutating: true,
        async handler({ input, ctx, env }) {
          const toolId = String(input.toolId || '').trim();
          const def = getToolDefinition(toolId);
          if (!def) {
            throw new WorkerDomainError('UNKNOWN_TOOL', `Tool '${toolId}' is not registered in the catalog.`, 404);
          }

          const callerScopes = new Set(ctx.scopes);
          const missingScopes = def.requiredScopes.filter((s) => !callerScopes.has(s) && !callerScopes.has('*'));
          if (missingScopes.length > 0) {
            throw new WorkerDomainError(
              'FORBIDDEN_TOOL_SCOPE',
              'Caller lacks the required scopes for this tool.',
              403,
              { missingScopes },
            );
          }

          const args = input.args && typeof input.args === 'object' && !Array.isArray(input.args)
            ? input.args
            : {};
          const argsHash = await computeArgsHash(args);

          let approvalReceipt = null;
          if (def.requiresApproval) {
            const approvalId = String(input.approvalId || ctx.approvalId || '').trim();
            if (!approvalId) {
              throw new WorkerDomainError(
                'APPROVAL_REQUIRED',
                `Mutating tool '${toolId}' requires an owner approval ticket (approvalId).`,
                403,
                { toolId, argsHash },
              );
            }
            const approvalRes = await callBoundWorker(
              env?.PROFILE_SERVICE,
              '/internal/execute',
              {
                action: 'consume_approval',
                input: { approvalId, toolId, argsHash },
              },
              ctx,
              { secret: env.INTERNAL_SIGNING_SECRET, nowMs: env.__NOW_MS },
            );
            if (!approvalRes.ok) {
              await recordAudit(env, ctx, `tool:${toolId}`, 'approval_rejected', null, {
                code: approvalRes.code,
                approvalId,
              });
              throw new WorkerDomainError(
                approvalRes.code || 'APPROVAL_REJECTED',
                approvalRes.message || 'Owner approval was rejected for this tool call.',
                approvalRes.httpStatus || 403,
              );
            }
            approvalReceipt = approvalRes.data;
          }

          const bindingName = WORKER_TO_BINDING[def.worker];
          const targetBinding = bindingName ? env?.[bindingName] : null;
          if (!targetBinding || typeof targetBinding.fetch !== 'function') {
            await recordAudit(env, ctx, `tool:${toolId}`, 'binding_unavailable', null, {
              worker: def.worker,
              domain: def.domain,
            });
            throw new WorkerDomainError(
              'TOOL_WORKER_UNAVAILABLE',
              `Target Worker '${def.worker}' for domain '${def.domain}' is not bound.`,
              503,
              { toolId, worker: def.worker, domain: def.domain },
            );
          }

          const downstreamAction = typeof input.workerAction === 'string' && input.workerAction.trim()
            ? input.workerAction.trim()
            : (def.domain === 'pc' && toolId === 'pc.status' ? 'get_status'
              : def.domain === 'pc' ? 'execute_pc_tool'
                : 'execute_tool');

          const downstreamRes = await callBoundWorker(
            targetBinding,
            '/internal/execute',
            {
              action: downstreamAction,
              input: {
                toolId,
                args,
                argsHash,
                approvalId: approvalReceipt?.approvalId ?? null,
              },
            },
            { ...ctx, approvalId: approvalReceipt?.approvalId ?? ctx.approvalId },
            { secret: env.INTERNAL_SIGNING_SECRET, nowMs: env.__NOW_MS },
          );

          if (!downstreamRes.ok) {
            await recordAudit(env, ctx, `tool:${toolId}`, 'failed', null, {
              worker: def.worker,
              domain: def.domain,
              code: downstreamRes.code,
            });
            throw new WorkerDomainError(
              downstreamRes.code || 'TOOL_EXECUTION_FAILED',
              downstreamRes.message || 'Tool execution failed.',
              downstreamRes.httpStatus || 502,
              { toolId, domain: def.domain, worker: def.worker },
            );
          }

          const receipt = {
            id: `rcpt_${crypto.randomUUID()}`,
            toolId,
            worker: def.worker,
            domain: def.domain,
            verifiedExecution: true,
            approvalId: approvalReceipt?.approvalId ?? null,
            traceId: ctx.traceId,
            executedAt: new Date(typeof env?.__NOW_MS === 'number' ? env.__NOW_MS : Date.now()).toISOString(),
          };

          await recordAudit(env, ctx, `tool:${toolId}`, 'succeeded', receipt.id, {
            worker: def.worker,
            domain: def.domain,
            approvalId: receipt.approvalId,
          });

          return {
            receipt,
            result: downstreamRes.data,
          };
        },
      },
    },
  });
}

export default createToolsWorker();
