import React from 'react';
import Link from 'next/link';
import { TRINITY_OWNER_INFO } from '../lib/legalDocs';

export const Footer: React.FC = () => {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-slate-800 bg-slate-950 px-6 py-5 text-xs text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <p className="text-slate-200">
            © {year} <strong>{TRINITY_OWNER_INFO.fullName}</strong> ({TRINITY_OWNER_INFO.aliases} ·{' '}
            {TRINITY_OWNER_INFO.role} · {TRINITY_OWNER_INFO.collective}).
          </p>
          <p className="text-[11px] text-emerald-400">
            GDPR &amp; EU AI Act: Spracúvanie v súlade s GDPR (EÚ 2016/679) a zákonom č. 18/2018 Z. z.
            Výstupy AI si vždy nezávisle overte.
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <Link href="/legal/ownership" className="hover:text-sky-400">
            List vlastníctva
          </Link>
          <Link href="/legal/privacy" className="text-emerald-400 hover:text-emerald-300">
            GDPR &amp; Súkromie
          </Link>
          <Link href="/legal/terms" className="hover:text-sky-400">
            Podmienky
          </Link>
          <Link href="/legal/license" className="hover:text-sky-400">
            Licencie
          </Link>
          <Link href="/legal/ai-disclosure" className="hover:text-sky-400">
            EU AI Act
          </Link>
        </div>
      </div>
    </footer>
  );
};
