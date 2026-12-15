import { TrinityWorkspaceShell } from '@/src/ui/layout/TrinityWorkspaceShell';

export default function TrinityWorkspacePage() {
  return (
    <TrinityWorkspaceShell
      environment="production"
      domainLabel="auru.space"
      callerLabel="owner:basterix"
      isRootOwner={true}
    />
  );
}
