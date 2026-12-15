/**
 * Cognitive Decision & Kalman Node Stability Engine for Trinity Rebuild.
 * - 1D Kalman filter estimates real PC/tunnel latency and stabilityScore (0.0 - 1.0)
 * - Orchestration arbiter combines Planner confidence, Critic risk score, and node stability
 * - Preflight guard defers risky mutations when heartbeat is stale or stability/latency is poor
 */

export const MUTATING_BRIDGE_TOOLS = Object.freeze(new Set([
  'fs_write',
  'shell_exec',
  'web_click_fill',
  'web_form_submit',
  'pc.fs_write',
  'pc.shell_exec',
]));

export function updateNodeKalmanState(prev, sample) {
  const processNoise = 15;
  const measurementNoise = 120;
  const sampleLatency = Number.isFinite(sample?.latencyMs) ? Math.max(0, sample.latencyMs) : 5000;
  const ok = Boolean(sample?.ok);
  const timestampMs = Number.isFinite(sample?.timestampMs) ? sample.timestampMs : Date.now();

  const priorLatency = prev ? prev.estimatedLatencyMs : sampleLatency;
  const priorCov = prev ? prev.errorCovariance + processNoise : 100;
  const kalmanGain = priorCov / (priorCov + measurementNoise);
  const measuredLatency = ok ? sampleLatency : Math.max(priorLatency * 2, 5000);

  const estimatedLatencyMs = priorLatency + kalmanGain * (measuredLatency - priorLatency);
  const errorCovariance = (1 - kalmanGain) * priorCov;

  const prevStability = prev ? prev.stabilityScore : 0.85;
  const rawSuccess = ok ? 1.0 : 0.0;
  const latencyPenalty = estimatedLatencyMs > 1500
    ? Math.min((estimatedLatencyMs - 1500) / 5000, 0.4)
    : 0;
  const stabilityScore = Math.max(
    0,
    Math.min(1, prevStability * 0.75 + rawSuccess * 0.25 - latencyPenalty),
  );

  return {
    estimatedLatencyMs: Math.round(estimatedLatencyMs * 10) / 10,
    stabilityScore: Math.round(stabilityScore * 1000) / 1000,
    errorCovariance: Math.round(errorCovariance * 100) / 100,
    updatedAt: new Date(timestampMs).toISOString(),
  };
}

export function evaluateOrchestrationVerdict(proposal, nodeState, isMutatingTool) {
  const plannerConfidence = Math.max(0, Math.min(1, Number(proposal?.plannerConfidence ?? 0)));
  const criticRiskScore = Math.max(0, Math.min(1, Number(proposal?.criticRiskScore ?? 1)));
  const stability = Math.max(0, Math.min(1, Number(nodeState?.stabilityScore ?? 0)));
  const concerns = Array.isArray(proposal?.criticConcerns) ? proposal.criticConcerns.map(String) : [];

  const effectiveConfidence = Math.round(
    plannerConfidence * (1 - criticRiskScore * 0.7) * stability * 1000,
  ) / 1000;

  if (criticRiskScore >= 0.85) {
    return {
      action: 'REJECT_HIGH_RISK',
      reason: `Critic rejected proposal due to high risk: ${concerns.join('; ') || 'unsafe operation'}`,
      effectiveConfidence,
      nodeStability: stability,
    };
  }

  if (isMutatingTool && stability < 0.65) {
    return {
      action: 'DEFER_UNSTABLE_NODE',
      reason: `Node stability (${stability}) is below the safe 0.65 threshold for mutating operations.`,
      effectiveConfidence,
      nodeStability: stability,
    };
  }

  if (isMutatingTool || criticRiskScore >= 0.35 || effectiveConfidence < 0.75) {
    return {
      action: 'REQUIRE_APPROVAL_TICKET',
      reason: 'Action requires an owner approval ticket (approvalId).',
      effectiveConfidence,
      nodeStability: stability,
    };
  }

  return {
    action: 'EXECUTE_READ_ONLY',
    reason: 'Read-only operation met confidence and node stability thresholds.',
    effectiveConfidence,
    nodeStability: stability,
  };
}

export function evaluateNodePreflight({ heartbeat, nodeState, tool, nowMs = Date.now() }) {
  const isMutating = MUTATING_BRIDGE_TOOLS.has(String(tool || ''));
  const maxHeartbeatAgeSec = 120;
  const minStability = isMutating ? 0.65 : 0.35;
  const maxMutatingLatencyMs = 4000;

  let heartbeatAgeSec = null;
  if (heartbeat?.receivedAt) {
    const hbMs = Date.parse(heartbeat.receivedAt);
    if (Number.isFinite(hbMs)) {
      heartbeatAgeSec = Math.max(0, Math.floor((nowMs - hbMs) / 1000));
    }
  }

  if (heartbeatAgeSec === null || heartbeatAgeSec > maxHeartbeatAgeSec) {
    return {
      canStart: false,
      decision: 'DEFER_STALE_HEARTBEAT',
      reason: heartbeatAgeSec === null
        ? 'Missing valid node heartbeat record.'
        : `Last node heartbeat is ${heartbeatAgeSec}s old (limit ${maxHeartbeatAgeSec}s).`,
      nodeState: nodeState ?? null,
      heartbeatAgeSec,
    };
  }

  const score = nodeState?.stabilityScore ?? 0;
  if (!nodeState || score < minStability) {
    return {
      canStart: false,
      decision: 'DEFER_LOW_STABILITY',
      reason: `Node stability (${score}) is below the safe threshold (${minStability}) for tool '${tool}'.`,
      nodeState: nodeState ?? null,
      heartbeatAgeSec,
    };
  }

  if (isMutating && nodeState.estimatedLatencyMs > maxMutatingLatencyMs) {
    return {
      canStart: false,
      decision: 'DEFER_HIGH_LATENCY',
      reason: `Estimated latency (${nodeState.estimatedLatencyMs} ms) exceeds the ${maxMutatingLatencyMs} ms limit for mutations.`,
      nodeState,
      heartbeatAgeSec,
    };
  }

  return {
    canStart: true,
    decision: 'START',
    reason: `Node is ready (stabilityScore=${score}, latency=${nodeState.estimatedLatencyMs} ms).`,
    nodeState,
    heartbeatAgeSec,
  };
}
