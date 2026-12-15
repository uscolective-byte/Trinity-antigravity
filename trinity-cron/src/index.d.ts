export interface CronWorkerEnv {
  DB?: D1Database;
  PC_STATE?: KVNamespace;
  TRINITY?: Fetcher;
  TRINITY_AUDIT?: Fetcher;
  TRINITY_SENTINEL?: Fetcher;
  CRON_ADMIN_TOKEN?: string;
  TRINITY_INTERNAL_KEY?: string;
  GRACE_PERIOD_HOURS?: string;
}

export interface ExpiryCheckSummary {
  ok: boolean;
  verdict: 'VERIFIED_SUCCESS' | 'DEPENDENCY_UNAVAILABLE' | 'FAILED_UNVERIFIED';
  traceId: string;
  checkedAt: string;
  cutoffIso: string;
  expiredSubscriptionsCount: number;
  expiredSubscriptionIds: string[];
  expiredDomainsCount: number;
  expiredDomainTenants: string[];
  errors: string[];
}

export function isAuthorizedManualTrigger(request: Request, env: CronWorkerEnv): boolean;
export function runExpiryCheck(
  env: CronWorkerEnv,
  traceId?: string,
  nowMs?: number
): Promise<ExpiryCheckSummary>;

declare const worker: {
  scheduled(controller: ScheduledController, env: CronWorkerEnv, ctx: ExecutionContext): Promise<void>;
  fetch(request: Request, env: CronWorkerEnv): Promise<Response>;
};

export default worker;
