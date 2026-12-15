'use client';

import React from 'react';
import type { WorkspaceMessage } from '../state/useTrinityWorkspace';

export interface VerdictStatusCardProps {
  message: WorkspaceMessage;
  onOpenTicketsTab?: () => void;
}

export const VerdictStatusCard: React.FC<VerdictStatusCardProps> = ({
  message,
  onOpenTicketsTab
}) => {
  const verdict = message.verdict || 'UNCHECKED';
  const badgeClass =
    verdict === 'VERIFIED_SUCCESS'
      ? 'tw-pill-emerald'
      : verdict === 'AWAITING_APPROVAL' || verdict === 'DEFERRED_UNSTABLE'
        ? 'tw-pill-amber'
        : 'tw-pill-rose';

  return (
    <div className="tw-verdict-card">
      <div className="tw-row-between">
        <span className={`tw-pill ${badgeClass}`}>{verdict}</span>
        {message.modelUsed && <span className="tw-meta">model: {message.modelUsed}</span>}
      </div>
      <div className="tw-verdict-body">{message.text}</div>
      <div className="tw-verdict-footer">
        {message.traceId && <code>traceId: {message.traceId}</code>}
        {message.evidence?.verifiedAt && (
          <span>overené: {new Date(message.evidence.verifiedAt).toLocaleTimeString('sk-SK')}</span>
        )}
        {typeof message.evidence?.repairAttempts === 'number' && (
          <span>opravy: {message.evidence.repairAttempts}/2</span>
        )}
      </div>
      {verdict === 'AWAITING_APPROVAL' && onOpenTicketsTab && (
        <button type="button" onClick={onOpenTicketsTab} className="tw-mini-btn tw-mt">
          Otvoriť čakajúci tiket
        </button>
      )}
    </div>
  );
};
