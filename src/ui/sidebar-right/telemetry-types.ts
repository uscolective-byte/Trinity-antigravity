export type ServiceVerificationStatus = 'VERIFIED' | 'UNAVAILABLE' | 'UNCHECKED';

export interface ServiceStatusItem {
  id: string;
  label: string;
  role: string;
  status: ServiceVerificationStatus;
  verifiedAt?: string;
  stabilityScore?: number;
  latencyMs?: number;
  detail?: string;
}

export interface ApprovalTicketItem {
  approvalId: string;
  deviceId: string;
  tool: string;
  args: Record<string, unknown>;
  argsHash: string;
  status: 'pending' | 'approved' | 'rejected' | 'consumed' | 'expired';
  createdAt: string;
  expiresAt: string;
  requestedBy: string;
}

export interface ToolCatalogEntry {
  name: string;
  access: 'READ-ONLY' | 'MUTATING';
  requiredScope: string;
  description: string;
}

export interface AuditTraceEntry {
  traceId: string;
  verdict: string;
  summary: string;
  verifiedAt: string;
  repairAttempts: number;
}
