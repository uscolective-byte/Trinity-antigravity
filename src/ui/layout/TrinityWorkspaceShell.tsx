'use client';

import React, { useState } from 'react';
import { BinaryMatrixCanvas } from './BinaryMatrixCanvas';
import { LeftNavSidebar } from './LeftNavSidebar';
import { CenterChatStage } from '../chat/CenterChatStage';
import { RightTelemetryDrawer, type RightDrawerTab } from '../sidebar-right/RightTelemetryDrawer';
import { useTrinityWorkspace } from '../state/useTrinityWorkspace';
import '../trinity-workspace.css';

export interface TrinityWorkspaceShellProps {
  environment: 'staging' | 'production';
  domainLabel: 'auru.dev' | 'auru.space';
  callerLabel: string;
  isRootOwner: boolean;
  baseUrl?: string;
}

export const TrinityWorkspaceShell: React.FC<TrinityWorkspaceShellProps> = ({
  environment,
  domainLabel,
  callerLabel,
  isRootOwner,
  baseUrl = ''
}) => {
  const [activeRightTab, setActiveRightTab] = useState<RightDrawerTab>('services');
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [matrixEnabled, setMatrixEnabled] = useState(true);

  const workspace = useTrinityWorkspace({ baseUrl });

  return (
    <div className="tw-shell">
      <BinaryMatrixCanvas opacity={0.08} enabled={matrixEnabled} />

      <LeftNavSidebar
        callerLabel={callerLabel}
        isRootOwner={isRootOwner}
        activeMode={workspace.activeMode}
        onModeChange={workspace.setActiveMode}
        matrixEnabled={matrixEnabled}
        onToggleMatrix={() => setMatrixEnabled((prev) => !prev)}
        onNewSession={workspace.resetSession}
      />

      <main className="tw-main">
        <header className="tw-topbar">
          <div className="tw-row-gap">
            <span className="tw-brand">TRINITY OS</span>
            <span
              className={`tw-pill ${
                environment === 'production' ? 'tw-pill-emerald' : 'tw-pill-amber'
              }`}
            >
              {environment.toUpperCase()} · {domainLabel}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setRightPanelOpen((prev) => !prev)}
            className="tw-mini-btn"
          >
            <span>Telemetria & Tikety</span>
            {workspace.pendingTicketsCount > 0 && (
              <span className="tw-count-badge">{workspace.pendingTicketsCount}</span>
            )}
          </button>
        </header>

        <CenterChatStage
          messages={workspace.messages}
          activeMode={workspace.activeMode}
          onModeChange={workspace.setActiveMode}
          isSending={workspace.isSending}
          onSend={workspace.sendDispatch}
          onOpenTicketsTab={() => {
            setActiveRightTab('tickets');
            setRightPanelOpen(true);
          }}
        />
      </main>

      {rightPanelOpen && (
        <RightTelemetryDrawer
          activeTab={activeRightTab}
          onTabChange={setActiveRightTab}
          pendingTicketsCount={workspace.pendingTicketsCount}
          services={workspace.services}
          tickets={workspace.tickets}
          tools={workspace.tools}
          auditLogs={workspace.auditLogs}
          isRefreshingServices={workspace.isRefreshingStatus}
          onRefreshServices={workspace.refreshBridgeStatus}
          onDecideTicket={workspace.decideTicket}
        />
      )}
    </div>
  );
};
