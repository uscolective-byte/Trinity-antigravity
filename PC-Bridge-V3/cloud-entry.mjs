import { WorkerEntrypoint } from 'cloudflare:workers';
import { readBoundBridgeSummary } from './summary.mjs';
export { BridgeState, default } from './worker.mjs';

// Internal named entrypoint: only a read, with a deployment-configured device.
export class BridgeSummary extends WorkerEntrypoint {
  async readStatus() {
    return readBoundBridgeSummary(this.env);
  }
}
