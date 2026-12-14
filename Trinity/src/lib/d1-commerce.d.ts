export type ProductType = 'ai_assistant' | 'domain_lease' | 'automation_step';
export type BillingProvider = 'paypal' | 'revolut' | 'stripe' | 'manual_owner';

export interface DeductCreditsParams {
  tenantId?: string;
  subscriptionId?: string | null;
  traceId?: string;
  callerId: string;
  productType?: ProductType;
  modelUsed?: string | null;
  inputTokens?: number;
  outputTokens?: number;
  creditsToCharge?: number;
  estimatedCostMicroEur?: number;
  nowMs?: number;
}

export interface DeductCreditsResult {
  ok: boolean;
  role: 'ROOT_OWNER' | 'TENANT';
  code?: 'TENANT_NOT_FOUND' | 'TENANT_INACTIVE' | 'SUBSCRIPTION_INACTIVE' | 'MODEL_NOT_ALLOWED' | 'QUOTA_EXCEEDED';
  message?: string;
  usageId: string | null;
  subscriptionId?: string;
  creditsCharged: number;
  remainingCredits: number | null;
  status: 'succeeded' | 'blocked_quota';
  traceId: string;
}

export interface ProcessPaymentWebhookParams {
  provider: BillingProvider;
  webhookSecret: string;
  rawBody: string;
  signatureHex: string;
  nowMs?: number;
}

export interface ProcessPaymentWebhookResult {
  ok: boolean;
  code?: string;
  message?: string;
  idempotentReplay?: boolean;
  eventId?: string;
  provider?: string;
  externalEventId?: string;
  appliedCredits?: number;
  domainActivated?: boolean;
}

export function deductCreditsAndRecordUsage(
  db: unknown,
  params: DeductCreditsParams,
): Promise<DeductCreditsResult>;

export function processPaymentWebhook(
  db: unknown,
  params: ProcessPaymentWebhookParams,
): Promise<ProcessPaymentWebhookResult>;
