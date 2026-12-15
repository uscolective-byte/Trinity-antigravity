'use client';

import React, { useState } from 'react';
import type { DispatchMode, SendWorkspaceInput, WorkspaceMessage } from '../state/useTrinityWorkspace';
import { VerdictStatusCard } from './VerdictStatusCard';

export interface CenterChatStageProps {
  messages: WorkspaceMessage[];
  activeMode: DispatchMode;
  onModeChange: (mode: DispatchMode) => void;
  isSending: boolean;
  onSend: (input: SendWorkspaceInput) => Promise<void>;
  onOpenTicketsTab: () => void;
}

export const CenterChatStage: React.FC<CenterChatStageProps> = ({
  messages,
  activeMode,
  onModeChange,
  isSending,
  onSend,
  onOpenTicketsTab
}) => {
  const [draft, setDraft] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSending) return;
    setDraft('');
    await onSend({ mode: activeMode, prompt: trimmed });
  };

  return (
    <section className="tw-center-stage" aria-label="Hlavný chat Trinity">
      <div className="tw-messages-scroll">
        {messages.length === 0 ? (
          <div className="tw-welcome-card">
            <div className="tw-welcome-title">TRINITY OS // SOVEREIGN WORKSPACE</div>
            <p className="tw-welcome-desc">
              Hlavný chat striktne oddeľuje text modelu od overených akcií (
              <code>VERIFIED_SUCCESS</code>), schvaľovacích tiketov (<code>AWAITING_APPROVAL</code>)
              a chýb bez simulácie (<code>FAILED_UNVERIFIED</code>).
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`tw-msg-row ${msg.role === 'user' ? 'tw-msg-user' : 'tw-msg-assistant'}`}
            >
              {msg.role === 'user' ? (
                <div className="tw-user-bubble">{msg.text}</div>
              ) : (
                <VerdictStatusCard message={msg} onOpenTicketsTab={onOpenTicketsTab} />
              )}
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="tw-composer">
        <div className="tw-mode-switch">
          {(['chat', 'plan', 'execute_tool'] as DispatchMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onModeChange(mode)}
              className={`tw-mode-pill ${activeMode === mode ? 'tw-mode-pill-active' : ''}`}
            >
              {mode === 'chat' ? 'Chat' : mode === 'plan' ? 'Plán + Kritik' : 'Nástroj (MCP)'}
            </button>
          ))}
        </div>
        <div className="tw-composer-row">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Zadaj správu, plán alebo príkaz pre TRINITY..."
            className="tw-composer-input"
            disabled={isSending}
          />
          <button
            type="submit"
            disabled={isSending || draft.trim().length === 0}
            className="tw-send-btn"
          >
            {isSending ? 'Beží...' : 'Odoslať'}
          </button>
        </div>
      </form>
    </section>
  );
};
