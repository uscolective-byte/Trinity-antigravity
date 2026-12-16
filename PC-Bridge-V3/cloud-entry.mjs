import { WorkerEntrypoint } from 'cloudflare:workers';
import { readBoundBridgeSummary } from './summary.mjs';
import { receiveTrainingHeartbeat } from './training-ingress.mjs';
export { BridgeState } from './worker.mjs';
export default { fetch(request, env) { return receiveTrainingHeartbeat(request, env); } };

// Internal named entrypoint: only a read, with a deployment-configured device.
export class BridgeSummary extends WorkerEntrypoint {
  async readStatus() {
    return readBoundBridgeSummary(this.env);
  }
}
