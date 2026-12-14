import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';

const targets = {
  space: 'https://auru.space/health',
  dev: 'https://auru.dev/health',
  stagingGateway: 'http://127.0.0.1:8793/health'
};

async function inspect([name, url]) {
  try {
    const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (!response.ok) return [name, { reachable: false, http: response.status }];
    const data = await response.json();
    if (name === 'stagingGateway') {
      return [name, { reachable: true, cloud: data.cloud, heartbeat: data.pc_bridge,
        lastCloudSuccess: data.cloud_last_success_at, lastHeartbeat: data.pc_bridge_last_success_at }];
    }
    return [name, { reachable: true, service: data.service, environment: data.environment,
      deployment: data.deployment?.id, version: data.version }];
  } catch (error) {
    return [name, { reachable: false, error: error.cause?.code || error.name }];
  }
}

serveStdio(() => {
  const server = new McpServer({ name: 'trinity-pc-status', version: '1.0.0' });
  server.registerTool('trinity_sync_status', {
    description: 'Read the live public Trinity deployments and the paired staging gateway heartbeat on this PC.',
    inputSchema: {}
  }, async () => {
    const results = await Promise.all(Object.entries(targets).map(inspect));
    return { content: [{ type: 'text', text: JSON.stringify(Object.fromEntries(results)) }] };
  });
  return server;
});
