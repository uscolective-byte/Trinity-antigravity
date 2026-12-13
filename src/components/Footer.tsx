import React from "react";
import Link from "next/link";

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-slate-800 bg-slate-950 px-6 py-5 text-xs text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-slate-200">© {year} <strong>Ivan Sabo</strong> (Owner &amp; Chief Architect of TRINITY · Underground Street colective).</p>
          <p className="text-[11px] text-emerald-400">GDPR &amp; AI Transparency: Spracúvanie v súlade s GDPR a zákonom č. 18/2018 Z. z. Výstupy AI si vždy overte.</p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/legal/ownership" className="hover:text-sky-400">Ownership</Link>
          <Link href="/legal/privacy" className="text-emerald-400 hover:text-emerald-300">GDPR &amp; Privacy</Link>
          <Link href="/legal/terms" className="hover:text-sky-400">Terms</Link>
          <Link href="/legal/ai-disclosure" className="hover:text-sky-400">EU AI Act</Link>
        </div>
      </div>
    </footer>
  );
};
