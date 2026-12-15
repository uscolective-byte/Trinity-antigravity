/**
 * Commercial Multi-Tenant Gate (Root Owner vs Paying Tenant)
 * + Authenticated At-Rest Encryption (AES-256-GCM via Web Crypto API)
 * for sensitive records (contacts, notes, phone/bridge bindings).
 */

const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });

export const ROOT_OWNER_IDS = Object.freeze(new Set(['owner:basterix', 'owner-basterix']));

export const PLAN_MODELS = Object.freeze({
  starter: Object.freeze(['@cf/meta/llama-3.1-8b-instruct-fp8-fast']),
  pro: Object.freeze(['@cf/meta/llama-3.1-8b-instruct-fp8-fast', '@cf/meta/llama-3.3-70b-instruct-fp8-fast']),
  enterprise: Object.freeze(['@cf/meta/llama-3.1-8b-instruct-fp8-fast', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', 'gemini-pro']),
});

export function verifyCommercialAccess({
  callerId,
  tenant = null,
  estimatedCostCredits = 1,
  requestedModel = null,
}) {
  if (ROOT_OWNER_IDS.has(String(callerId || ''))) {
    return {
      allowed: true,
      role: 'ROOT_OWNER',
      chargeCredits: 0,
    };
  }

  if (!tenant || typeof tenant !== 'object' || !tenant.tenantId) {
    return {
      allowed: false,
      role: 'TENANT',
      code: 'TENANT_NOT_FOUND',
      reason: 'Valid client account identifier (tenantId) is required.',
    };
  }

  if (tenant.status !== 'active') {
    return {
      allowed: false,
      role: 'TENANT',
      code: 'SUBSCRIPTION_INACTIVE',
      reason: `Subscription for '${tenant.tenantId}' is not active (status: ${tenant.status}).`,
    };
  }

  const used = Number(tenant.creditsUsed ?? 0);
  const limit = Number(tenant.monthlyCreditsLimit ?? 0);
  const cost = Math.max(0, Number(estimatedCostCredits ?? 1));
  if (used + cost > limit) {
    return {
      allowed: false,
      role: 'TENANT',
      code: 'QUOTA_EXCEEDED',
      reason: `Monthly credit limit exhausted (${used}/${limit}).`,
    };
  }

  const allowedModels = Array.isArray(tenant.allowedModels)
    ? tenant.allowedModels
    : (PLAN_MODELS[tenant.plan] ?? PLAN_MODELS.starter);

  if (requestedModel && !allowedModels.includes(requestedModel)) {
    return {
      allowed: false,
      role: 'TENANT',
      code: 'MODEL_NOT_IN_PLAN',
      reason: `Model '${requestedModel}' is not included in plan '${tenant.plan}'.`,
    };
  }

  return {
    allowed: true,
    role: 'TENANT',
    tenantId: tenant.tenantId,
    plan: tenant.plan,
    chargeCredits: cost,
    remainingCredits: limit - (used + cost),
  };
}

function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function deriveAesKey(masterKeySecret) {
  if (typeof masterKeySecret !== 'string' || masterKeySecret.length < 32) {
    throw new Error('Master encryption key must be at least 32 characters.');
  }
  const keyMaterial = await crypto.subtle.digest('SHA-256', encoder.encode(masterKeySecret));
  return crypto.subtle.importKey('raw', keyMaterial, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptAtRest(plaintextObj, masterKeySecret, aad = '') {
  const key = await deriveAesKey(masterKeySecret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encodedPlain = encoder.encode(JSON.stringify(plaintextObj));
  const params = {
    name: 'AES-GCM',
    iv,
    ...(aad ? { additionalData: encoder.encode(String(aad)) } : {}),
  };
  const cipherBuffer = await crypto.subtle.encrypt(params, key, encodedPlain);
  return {
    alg: 'AES-256-GCM',
    v: 1,
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

export async function decryptAtRest(envelope, masterKeySecret, aad = '') {
  if (!envelope || envelope.alg !== 'AES-256-GCM' || !envelope.iv || !envelope.ciphertext) {
    throw new Error('INVALID_CIPHERTEXT_ENVELOPE');
  }
  const key = await deriveAesKey(masterKeySecret);
  const iv = base64ToBytes(envelope.iv);
  const ciphertext = base64ToBytes(envelope.ciphertext);
  const params = {
    name: 'AES-GCM',
    iv,
    ...(aad ? { additionalData: encoder.encode(String(aad)) } : {}),
  };
  const plainBuffer = await crypto.subtle.decrypt(params, key, ciphertext);
  return JSON.parse(decoder.decode(new Uint8Array(plainBuffer)));
}
