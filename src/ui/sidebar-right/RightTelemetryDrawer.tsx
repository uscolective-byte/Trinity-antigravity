'use client';

import React from 'react';
import { ApprovalTicketsTab } from './ApprovalTicketsTab';
import type {
  ApprovalTicketItem,
  AuditTraceEntry,
  ServiceStatusItem,
  ToolCatalogEntry
} from './telemetry-types';

export type RightDrawerTab = 'services' | 'tickets' | 'tools';

export interface RightTelemetryDrawerProps {
  activeTab: RightDrawerTab;
  onTabChange: (tab: RightDrawerTab) => void;
  pendingTicketsCount: number;
  services: ServiceStatusItem[];
  tickets: ApprovalTicketItem[];
  tools: ToolCatalogEntry[];
  auditLogs: AuditTraceEntry[];
  isRefreshingServices?: boolean;
  onRefreshServices: () => void;
  onDecideTicket: (approvalId: string, decision: 'approve' | 'reject') => Promise<void>;
  className?: string;
}

export const RightTelemetryDrawer: React.FC<RightTelemetryDrawerProps> = ({
  activeTab,
  onTabChange,
  pendingTicketsCount,
  services,
  tickets,
  tools,
  auditLogs,
  isRefreshingServices = false,
  onRefreshServices,
  onDecideTicket,
  className = ''
}) => {
  return (
    <aside className={`tw-right-drawer ${className}`} aria-label="Telemetria, tikety a nástroje">
      <div className="tw-tab-bar">
        <button
          type="button"
          onClick={() => onTabChange('services')}
          className={`tw-tab-btn ${activeTab === 'services' ? 'tw-tab-active-emerald' : ''}`}
        >
          Služby
        </button>
        <button
          type="button"
          onClick={() => onTabChange('tickets')}
          className={`tw-tab-btn ${activeTab === 'tickets' ? 'tw-tab-active-amber' : ''}`}
        >
          <span>Tikety</span>
          {pendingTicketsCount > 0 && <span className="tw-count-badge">{pendingTicketsCount}</span>}
        </button>
        <button
          type="button"
          onClick={() => onTabChange('tools')}
          className={`tw-tab-btn ${activeTab === 'tools' ? 'tw-tab-active-cyan' : ''}`}
        >
          Nástroje
        </button>
      </div>

      <div className="tw-drawer-body">
        {activeTab === 'services' && (
          <div className="tw-stack">
            <div className="tw-row-between">
              <span className="tw-section-micro">Overený stav vrstiev</span>
              <button
                type="button"
                disabled={isRefreshingServices}
                onClick={onRefreshServices}
                className="tw-mini-btn"
              >
                {isRefreshingServices ? 'Overujem...' : 'Overiť teraz'}
              </button>
            </div>

            {services.map((svc) => {
              const badgeClass =
                svc.status === 'VERIFIED'
                  ? 'tw-pill-emerald'
                  : svc.status === 'UNAVAILABLE'
                    ? 'tw-pill-rose'
                    : 'tw-pill-neutral';
              const badgeText =
                svc.status === 'VERIFIED'
                  ? 'OVERENÉ'
                  : svc.status === 'UNAVAILABLE'
                    ? 'VÝPADOK'
                    : 'NEOVERENÉ';

              return (
                <div key={svc.id} className="tw-card">
                  <div className="tw-row-between">
                    <div>
                      <div className="tw-card-title">{svc.label}</div>
                      <div className="tw-meta">{svc.role}</div>
                    </div>
                    <span className={`tw-pill ${badgeClass}`}>{badgeText}</span>
                  </div>

                  {(typeof svc.stabilityScore === 'number' || typeof svc.latencyMs === 'number') && (
                    <div className="tw-metrics-row">
                      {typeof svc.stabilityScore === 'number' && (
                        <span>
                          Stabilita:{' '}
                          <strong
                            className={
                              svc.stabilityScore >= 0.65 ? 'tw-text-emerald' : 'tw-text-amber'
                            }
                          >
                            {Math.round(svc.stabilityScore * 100)}%
                          </strong>
                        </span>
                      )}
                      {typeof svc.latencyMs === 'number' && (
                        <span>Latencia: {Math.round(svc.latencyMs)} ms</span>
                      )}
                    </div>
                  )}

                  {svc.detail && <div className="tw-detail">{svc.detail}</div>}
                  {svc.verifiedAt && (
                    <div className="tw-timestamp">
                      Overené: {new Date(svc.verifiedAt).toLocaleTimeString('sk-SK')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'tickets' && (
          <ApprovalTicketsTab tickets={tickets} onDecideTicket={onDecideTicket} />
        )}

        {activeTab === 'tools' && (
          <div className="tw-stack-lg">
            <div>
              <div className="tw-section-micro tw-mb">Katalóg MCP nástrojov</div>
              <div className="tw-stack">
                {tools.map((tool) => (
                  <div key={tool.name} className="tw-card">
                    <div className="tw-row-between">
                      <code className="tw-card-title">{tool.name}</code>
                      <span
                        className={`tw-pill ${
                          tool.access === 'MUTATING' ? 'tw-pill-amber' : 'tw-pill-cyan'
                        }`}
                      >
                        {tool.access}
                      </span>
                    </div>
                    <div className="tw-detail">{tool.description}</div>
                    <div className="tw-timestamp">
                      Scope: <code>{tool.requiredScope}</code>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="tw-section-micro tw-mb">Posledné auditné dôkazy</div>
              {auditLogs.length === 0 ? (
                <div className="tw-empty-box">
                  Zatiaľ žiadne zaznamenané trace dôkazy v tejto relácii.
                </div>
              ) : (
                <div className="tw-stack">
                  {auditLogs.map((entry) => (
                    <div key={entry.traceId} className="tw-card">
                      <div className="tw-row-between">
                        <span className="tw-text-emerald tw-bold">{entry.verdict}</span>
                        <span className="tw-meta">opravy: {entry.repairAttempts}/2</span>
                      </div>
                      <div className="tw-detail">{entry.summary}</div>
                      <div className="tw-timestamp tw-code-truncate">traceId: {entry.traceId}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
