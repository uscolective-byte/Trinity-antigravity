'use client';

import React, { useEffect, useState } from 'react';
import type { ApprovalTicketItem } from './telemetry-types';

export interface ApprovalTicketsTabProps {
  tickets: ApprovalTicketItem[];
  onDecideTicket: (approvalId: string, decision: 'approve' | 'reject') => Promise<void>;
}

function formatRemainingSeconds(expiresAtIso: string, nowMs: number): number {
  const expMs = Date.parse(expiresAtIso);
  if (!Number.isFinite(expMs)) return 0;
  return Math.max(0, Math.floor((expMs - nowMs) / 1000));
}

function shortenHash(hash: string): string {
  if (hash.length <= 16) return hash;
  return `${hash.slice(0, 8)}…${hash.slice(-8)}`;
}

export const ApprovalTicketsTab: React.FC<ApprovalTicketsTabProps> = ({
  tickets,
  onDecideTicket
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [copiedHashId, setCopiedHashId] = useState<string | null>(null);
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleDecision = async (approvalId: string, decision: 'approve' | 'reject') => {
    setSubmittingId(approvalId);
    setActionErrors((prev) => {
      const next = { ...prev };
      delete next[approvalId];
      return next;
    });
    try {
      await onDecideTicket(approvalId, decision);
    } catch (err) {
      setActionErrors((prev) => ({
        ...prev,
        [approvalId]: (err as Error).message || 'Akcia zlyhala.'
      }));
    } finally {
      setSubmittingId(null);
    }
  };

  const handleCopyHash = async (approvalId: string, fullHash: string) => {
    try {
      await navigator.clipboard.writeText(fullHash);
      setCopiedHashId(approvalId);
      window.setTimeout(() => {
        setCopiedHashId((curr) => (curr === approvalId ? null : curr));
      }, 1500);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  if (tickets.length === 0) {
    return (
      <div className="tw-empty-box">
        Žiadne čakajúce schvaľovacie tikety. Mutujúce operácie (<code>fs_write</code>,{' '}
        <code>shell_exec</code>, <code>web_form_submit</code>) sa zobrazia tu pred vykonaním.
      </div>
    );
  }

  return (
    <div className="tw-stack">
      {tickets.map((ticket) => {
        const remainingSec = formatRemainingSeconds(ticket.expiresAt, nowMs);
        const isExpired =
          ticket.status === 'expired' || (ticket.status === 'pending' && remainingSec === 0);
        const isPending = ticket.status === 'pending' && !isExpired;
        const isBusy = submittingId === ticket.approvalId;

        return (
          <article
            key={ticket.approvalId}
            className={`tw-card ${isPending ? 'tw-card-pending' : 'tw-card-muted'}`}
          >
            <div className="tw-row-between">
              <div className="tw-row-gap">
                <span className="tw-pill tw-pill-amber">{ticket.tool}</span>
                <span className="tw-meta">uzol: {ticket.deviceId}</span>
              </div>
              {isPending ? (
                <span className="tw-pill tw-pill-amber">TTL {remainingSec}s</span>
              ) : (
                <span className="tw-pill tw-pill-neutral">
                  {isExpired ? 'EXPIRED' : ticket.status.toUpperCase()}
                </span>
              )}
            </div>

            <div className="tw-kv-list">
              <div className="tw-row-between">
                <span className="tw-label">approvalId:</span>
                <code className="tw-code-truncate">{ticket.approvalId}</code>
              </div>
              <div className="tw-row-between">
                <span className="tw-label">argsHash:</span>
                <button
                  type="button"
                  onClick={() => handleCopyHash(ticket.approvalId, ticket.argsHash)}
                  title={ticket.argsHash}
                  className="tw-hash-btn"
                >
                  {copiedHashId === ticket.approvalId ? 'Skopírované' : shortenHash(ticket.argsHash)}
                </button>
              </div>
              <div className="tw-row-between">
                <span className="tw-label">žiadateľ:</span>
                <span>{ticket.requestedBy}</span>
              </div>
            </div>

            <div className="tw-args-wrap">
              <div className="tw-section-micro">Argumenty (viazané na argsHash)</div>
              <pre className="tw-args-pre">{JSON.stringify(ticket.args, null, 2)}</pre>
            </div>

            {actionErrors[ticket.approvalId] && (
              <div className="tw-error-box">{actionErrors[ticket.approvalId]}</div>
            )}

            {isPending && (
              <div className="tw-btn-row">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDecision(ticket.approvalId, 'approve')}
                  className="tw-btn tw-btn-approve"
                >
                  {isBusy ? 'Spracúvam...' : 'Schváliť'}
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDecision(ticket.approvalId, 'reject')}
                  className="tw-btn tw-btn-reject"
                >
                  Zamietnuť
                </button>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};
