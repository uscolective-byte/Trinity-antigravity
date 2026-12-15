'use client';

import React from 'react';
import type { DispatchMode } from '../state/useTrinityWorkspace';

export interface LeftNavSidebarProps {
  callerLabel: string;
  isRootOwner: boolean;
  activeMode: DispatchMode;
  onModeChange: (mode: DispatchMode) => void;
  matrixEnabled: boolean;
  onToggleMatrix: () => void;
  onNewSession: () => void;
  className?: string;
}

export const LeftNavSidebar: React.FC<LeftNavSidebarProps> = ({
  callerLabel,
  isRootOwner,
  activeMode,
  onModeChange,
  matrixEnabled,
  onToggleMatrix,
  onNewSession,
  className = ''
}) => {
  return (
    <aside className={`tw-left-sidebar ${className}`} aria-label="Navigácia a relácie">
      <div className="tw-left-top">
        <button type="button" onClick={onNewSession} className="tw-new-session-btn">
          + Nová relácia
        </button>

        <div className="tw-section-micro tw-mt">Režim vstupu</div>
        <div className="tw-stack-sm">
          {(['chat', 'plan', 'execute_tool'] as DispatchMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => onModeChange(mode)}
              className={`tw-nav-item ${activeMode === mode ? 'tw-nav-item-active' : ''}`}
            >
              {mode === 'chat'
                ? '• Chat'
                : mode === 'plan'
                  ? '• Plán (Critic)'
                  : '• Nástroj (MCP)'}
            </button>
          ))}
        </div>
      </div>

      <div className="tw-left-bottom">
        <button type="button" onClick={onToggleMatrix} className="tw-mini-btn tw-full-width">
          Binárne pozadie: {matrixEnabled ? 'ZAP' : 'VYP'}
        </button>
        <div className="tw-account-box">
          <div className="tw-card-title">{callerLabel}</div>
          <div className="tw-meta">{isRootOwner ? 'Ring 0 · Root Owner' : 'Tenant Workspace'}</div>
        </div>
      </div>
    </aside>
  );
};
