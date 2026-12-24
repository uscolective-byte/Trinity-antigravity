/**
 * @module TRINITY_OMNI_CORE
 * @subsystem CORE_RUNTIME
 * @author Basterix (Root Architect)
 * @license Sovereign Irrevocable Covenant
 * @description Module trinity-master-secrets.js (Trinity/src/trinity-master-secrets.js) in the TRINITY OMNI-CORE ecosystem.
 */
/**
 * TRINITY_MASTER — named, least-privilege Secrets Store integration.
 *
 * Store metadata is public deployment configuration; secret values are never
 * returned to API clients, logged, persisted, or surfaced in diagnostics.
 * Cloudflare Secrets Store bindings use asynchronous binding.get().
 */
export const TRINITY_MASTER_NAME='TRINITY_MASTER';

export const TRINITY_MASTER_BINDINGS=Object.freeze({
  gemini:'TRINITY_MASTER_GOOGLE',
  copilot:'TRINITY_MASTER_COPILOT'
});

/**
 * Presence is not provider verification. Never invoke .get() from a public
 * "status" handler: reading secret material must remain server-internal.
 */
export function trinityMasterBindingStatus(env){
  return {
    controller:TRINITY_MASTER_NAME,
    status:'configuration_only',
    live_verified:false,
    providers:Object.fromEntries(Object.entries(TRINITY_MASTER_BINDINGS)
      .map(([provider,binding])=>[provider,{
        binding,
        configured:typeof env?.[binding]?.get==='function',
        verified:false
      }]))
  };
}

async function readBoundWorkerSecret(binding) {
  if (typeof binding?.get !== 'function') return null;
  try {
    const value = await binding.get();
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  } catch {
    // Binding errors may contain provider details. Do not log them.
    return null;
  }
}

/** Resolve only the Ollama credential, never an arbitrary binding name. */
export async function readOllamaWorkerSecret(env) {
  const explicit = env?.OLLAMA_API_KEY;
  if (typeof explicit === 'string' && explicit.trim()) return explicit.trim();
  const binding = env?.OLLAMA_SECRET;
  if (typeof binding === 'string' && binding.trim()) return binding.trim();
  return readBoundWorkerSecret(binding);
}

/**
 * Server-side only. Resolves an allowlisted Secrets Store binding for a
 * trusted provider adapter, never performs arbitrary binding-name lookups.
 */
export async function readTrinityMasterSecret(env,provider){
  const binding=Object.hasOwn(TRINITY_MASTER_BINDINGS,provider)
    ?TRINITY_MASTER_BINDINGS[provider]:null;
  return binding ? readBoundWorkerSecret(env?.[binding]) : null;
}
