'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  ApprovalTicketItem,
  AuditTraceEntry,
  ServiceStatusItem,
  ToolCatalogEntry
} from '../sidebar-right/telemetry-types';

export type DispatchMode = 'chat' | 'plan' | 'execute_tool';

export interface WorkspaceMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  createdAt: string;
  traceId?: string;
  verdict?: string;
  modelUsed?: string;
  evidence?: {
    verifiedAt: string;
    bindingsChecked?: string[];
    repairAttempts?: number;
    durationMs?: number;
  };
  approvalTicket?: ApprovalTicketItem;
  rawData?: unknown;
}

export interface SendWorkspaceInput {
  mode?: DispatchMode;
  prompt?: string;
  deviceId?: string;
  approvalId?: string;
  toolCall?: {
    tool: string;
    args: Record<string, unknown>;
    timeoutMs?: number;
  };
}

export interface UseTrinityWorkspaceOptions {
  baseUrl?: string;
  authToken?: string;
  defaultDeviceId?: string;
  initialTools?: ToolCatalogEntry[];
  autoPollStatusMs?: number;
}

const DEFAULT_SERVICES: ServiceStatusItem[] = [
  {
    id: 'trinity-entry',
    label: 'Hlavný Hub (trinity)',
    role: 'auru.space — vstupné jadro, identita a mesh router',
    status: 'UNCHECKED'
  },
  {
    id: 'trinity-ai',
    label: 'AI Router & Kritik',
    role: 'Workers AI, Gemini, plánovanie a kontrola rizika',
    status: 'UNCHECKED'
  },
  {
    id: 'trinity-cron',
    label: 'Commerce & Cron Engine',
    role: 'D1 expirácie predplatných, domén a kreditov',
    status: 'UNCHECKED'
  },
  {
    id: 'local-gateway',
    label: 'Local Gateway',
    role: 'Schvaľovacie tikety (approvalId + argsHash)',
    status: 'UNCHECKED'
  }
];

const DEFAULT_TOOLS: ToolCatalogEntry[] = [
  {
    name: 'trinity.health',
    access: 'READ-ONLY',
    requiredScope: 'fleet:read',
    description: 'Overí live /health a /ready produkčného hubu bez vedľajších účinkov.'
  },
  {
    name: 'fleet.inspect',
    access: 'READ-ONLY',
    requiredScope: 'fleet:read',
    description: 'Skontroluje živé service bindingy naprieč produkčným meshom.'
  },
  {
    name: 'cron.run_expiry_check',
    access: 'MUTATING',
    requiredScope: 'cron:run',
    description: 'Spustí kontrolu expirovaných predplatných a prenájmov domén v D1.'
  },
  {
    name: 'workspace.fs_write',
    access: 'MUTATING',
    requiredScope: 'workspace:write',
    description: 'Zapíše súbor až po schválení approvalId a overení kanonického argsHash.'
  }
];

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useTrinityWorkspace(options: UseTrinityWorkspaceOptions = {}) {
  const baseUrl = (options.baseUrl ?? '').replace(/\/+$/, '');
  const authToken = options.authToken;
  const defaultDeviceId = options.defaultDeviceId ?? 'BASTERIX';
  const autoPollStatusMs = options.autoPollStatusMs ?? 0;

  const [messages, setMessages] = useState<WorkspaceMessage[]>([]);
  const [services, setServices] = useState<ServiceStatusItem[]>(DEFAULT_SERVICES);
  const [tickets, setTickets] = useState<ApprovalTicketItem[]>([]);
  const [tools] = useState<ToolCatalogEntry[]>(options.initialTools ?? DEFAULT_TOOLS);
  const [auditLogs, setAuditLogs] = useState<AuditTraceEntry[]>([]);
  const [activeMode, setActiveMode] = useState<DispatchMode>('chat');
  const [isSending, setIsSending] = useState(false);
  const [isRefreshingStatus, setIsRefreshingStatus] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const buildHeaders = useCallback(
    (traceId: string): Record<string, string> => {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Trace-Id': traceId
      };
      if (authToken && authToken.trim().length > 0) {
        headers['Authorization'] = `Bearer ${authToken.trim()}`;
      }
      return headers;
    },
    [authToken]
  );

  const appendAuditLog = useCallback((entry: AuditTraceEntry) => {
    setAuditLogs((prev) => [entry, ...prev].slice(0, 50));
  }, []);

  const upsertTicket = useCallback((ticket: ApprovalTicketItem) => {
    setTickets((prev) => {
      const idx = prev.findIndex((t) => t.approvalId === ticket.approvalId);
      if (idx === -1) return [ticket, ...prev];
      const next = [...prev];
      next[idx] = { ...next[idx], ...ticket };
      return next;
    });
  }, []);

  const refreshBridgeStatus = useCallback(async () => {
    const traceId = createId('status');
    setIsRefreshingStatus(true);
    setLastError(null);
    const started = Date.now();
    try {
      const targetUrl = baseUrl ? `${baseUrl}/health` : '/api/skills';
      const res = await fetch(targetUrl, {
        method: 'GET',
        headers: buildHeaders(traceId),
        signal: AbortSignal.timeout(12_000)
      });
      const latencyMs = Date.now() - started;
      const checkedAt = new Date().toISOString();
      if (!res.ok) {
        const reason = `Kontrola stavu zlyhala (HTTP ${res.status}).`;
        setServices((prev) =>
          prev.map((svc) =>
            svc.id === 'trinity-entry'
              ? { ...svc, status: 'UNAVAILABLE', verifiedAt: checkedAt, latencyMs, detail: reason }
              : svc
          )
        );
        setLastError(reason);
        return;
      }
      setServices((prev) =>
        prev.map((svc) =>
          svc.id === 'trinity-entry'
            ? {
                ...svc,
                status: 'VERIFIED',
                verifiedAt: checkedAt,
                latencyMs,
                stabilityScore: 1,
                detail: `Endpoint ${targetUrl} odpovedal HTTP 200.`
              }
            : svc
        )
      );
      appendAuditLog({
        traceId,
        verdict: 'VERIFIED_SUCCESS',
        summary: `Overený stav vstupného jadra (${latencyMs} ms).`,
        verifiedAt: checkedAt,
        repairAttempts: 0
      });
    } catch (err) {
      const checkedAt = new Date().toISOString();
      const reason = `Spojenie zlyhalo: ${(err as Error).message}`;
      setServices((prev) =>
        prev.map((svc) =>
          svc.id === 'trinity-entry'
            ? { ...svc, status: 'UNAVAILABLE', verifiedAt: checkedAt, detail: reason }
            : svc
        )
      );
      setLastError(reason);
    } finally {
      setIsRefreshingStatus(false);
    }
  }, [appendAuditLog, baseUrl, buildHeaders]);

  const sendDispatch = useCallback(
    async (input: SendWorkspaceInput) => {
      const mode = input.mode ?? activeMode;
      const deviceId = input.deviceId ?? defaultDeviceId;
      const traceId = createId('trc');
      const nowIso = new Date().toISOString();
      const promptSummary =
        input.prompt?.trim() ||
        (input.toolCall ? `Nástroj ${input.toolCall.tool}` : 'Požiadavka bez textového popisu');

      setMessages((prev) => [
        ...prev,
        {
          id: createId('msg-u'),
          role: 'user',
          text: promptSummary,
          createdAt: nowIso,
          traceId
        }
      ]);

      setIsSending(true);
      setLastError(null);
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const endpoint = baseUrl ? `${baseUrl}/api/dispatch` : '/api/agent';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: buildHeaders(traceId),
          body: JSON.stringify({
            traceId,
            mode,
            prompt: input.prompt,
            message: input.prompt,
            deviceId,
            approvalId: input.approvalId,
            toolCall: input.toolCall
          }),
          signal: controller.signal
        });

        let data: Record<string, any> | null = null;
        try {
          data = (await res.json()) as Record<string, any>;
        } catch {
          data = null;
        }

        const resolvedTraceId = String(data?.traceId || traceId);
        const verdict =
          data?.verdict || (res.ok && data?.ok !== false ? 'VERIFIED_SUCCESS' : 'FAILED_UNVERIFIED');
        const verifiedAt = data?.evidence?.verifiedAt || new Date().toISOString();
        const repairAttempts = Number(data?.evidence?.repairAttempts ?? 0);

        if (data?.approvalTicket?.approvalId) {
          upsertTicket({
            ...data.approvalTicket,
            status: data.approvalTicket.status ?? 'pending'
          });
        }

        const displayText =
          verdict === 'AWAITING_APPROVAL'
            ? data?.reason || 'Mutujúca akcia čaká na tvoje schválenie v záložke Tikety.'
            : data?.data?.output ||
              data?.reply ||
              data?.response ||
              data?.reason ||
              data?.message ||
              (res.ok ? 'Požiadavka bola prijatá bez textového výstupu.' : `Volanie zlyhalo (HTTP ${res.status}).`);

        setMessages((prev) => [
          ...prev,
          {
            id: createId('msg-a'),
            role: 'assistant',
            text: String(displayText),
            createdAt: verifiedAt,
            traceId: resolvedTraceId,
            verdict,
            modelUsed: data?.data?.modelUsed || data?.model,
            evidence: {
              verifiedAt,
              bindingsChecked: data?.evidence?.bindingsChecked,
              repairAttempts,
              durationMs: data?.evidence?.durationMs
            },
            approvalTicket: data?.approvalTicket,
            rawData: data
          }
        ]);

        appendAuditLog({
          traceId: resolvedTraceId,
          verdict,
          summary: `${mode.toUpperCase()}: ${promptSummary.slice(0, 72)}`,
          verifiedAt,
          repairAttempts
        });
      } catch (err) {
        const verifiedAt = new Date().toISOString();
        const reason = `Chyba spojenia: ${(err as Error).message}`;
        setLastError(reason);
        setMessages((prev) => [
          ...prev,
          {
            id: createId('msg-err'),
            role: 'system',
            text: reason,
            createdAt: verifiedAt,
            traceId,
            verdict: 'FAILED_UNVERIFIED',
            evidence: { verifiedAt, repairAttempts: 0 }
          }
        ]);
      } finally {
        setIsSending(false);
        abortControllerRef.current = null;
      }
    },
    [activeMode, appendAuditLog, baseUrl, buildHeaders, defaultDeviceId, upsertTicket]
  );

  const decideTicket = useCallback(
    async (approvalId: string, decision: 'approve' | 'reject') => {
      const traceId = createId('appr');
      const endpoint = `${baseUrl}/api/bridge/approve`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: buildHeaders(traceId),
        body: JSON.stringify({ approvalId, decision })
      });
      const data = (await res.json().catch(() => null)) as Record<string, any> | null;
      if (!res.ok || !data?.ok) {
        throw new Error(data?.message || `Rozhodnutie zlyhalo (HTTP ${res.status}).`);
      }
      const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
      setTickets((prev) =>
        prev.map((t) => (t.approvalId === approvalId ? { ...t, status: nextStatus } : t))
      );
      appendAuditLog({
        traceId: data?.traceId || traceId,
        verdict: decision === 'approve' ? 'VERIFIED_SUCCESS' : 'BLOCKED_BY_CRITIC',
        summary: `Tiket ${approvalId} -> ${nextStatus.toUpperCase()}`,
        verifiedAt: new Date().toISOString(),
        repairAttempts: 0
      });
    },
    [appendAuditLog, baseUrl, buildHeaders]
  );

  useEffect(() => {
    if (!autoPollStatusMs || autoPollStatusMs < 5_000) return;
    const timer = window.setInterval(() => {
      void refreshBridgeStatus();
    }, autoPollStatusMs);
    return () => window.clearInterval(timer);
  }, [autoPollStatusMs, refreshBridgeStatus]);

  const pendingTicketsCount = useMemo(
    () => tickets.filter((t) => t.status === 'pending').length,
    [tickets]
  );

  const resetSession = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setLastError(null);
  }, []);

  return {
    messages,
    services,
    tickets,
    tools,
    auditLogs,
    activeMode,
    setActiveMode,
    isSending,
    isRefreshingStatus,
    lastError,
    pendingTicketsCount,
    refreshBridgeStatus,
    sendDispatch,
    decideTicket,
    resetSession
  };
}
