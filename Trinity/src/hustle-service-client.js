// Bounded internal calls. Never automatically repeat a POST: an expired response
// does not prove that the remote operation did not execute.
export async function callPrivateHustleJson(service, path, { method = 'GET', payload, timeoutMs = 8000, origin = 'https://hustle.internal' } = {}) {
  if (typeof service?.fetch !== 'function') throw new Error('HUSTLE_BINDING_MISSING');
  if (!['/health', '/run', '/discover', '/evaluate'].includes(path) ||
      !['https://hustle.internal', 'https://scout.internal', 'https://specialist.internal'].includes(origin) ||
      (path === '/evaluate' && (origin !== 'https://specialist.internal' || method !== 'POST')) ||
      !['GET', 'POST'].includes(method) ||
      !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60000) {
    throw new TypeError('Invalid internal Hustle request');
  }
  const controller = new AbortController();
  let timer;
  try {
    return await Promise.race([
      (async () => {
        // Workerd does not implement redirect: 'error'. Treat every non-2xx as a failure.
        const response = await service.fetch(origin + path, {
          method, signal: controller.signal, redirect: 'manual',
          ...(payload === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        });
        if (!response.ok) return { ok: false, status: response.status, body: null };
        return { ok: true, status: response.status, body: await response.json() };
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error('HUSTLE_REQUEST_TIMEOUT'));
          controller.abort();
        }, timeoutMs);
      })
    ]);
  } finally { clearTimeout(timer); }
}
