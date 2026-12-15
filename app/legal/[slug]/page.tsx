import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LEGAL_DOCS, readLegalDocument, type LegalDocSlug } from '@/src/lib/legalDocs';

const VALID_SLUGS = Object.keys(LEGAL_DOCS) as LegalDocSlug[];

export function generateStaticParams() {
  return VALID_SLUGS.map((slug) => ({ slug }));
}

export default async function LegalDocumentPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!VALID_SLUGS.includes(slug as LegalDocSlug)) {
    notFound();
  }

  const doc = readLegalDocument(slug as LegalDocSlug);

  return (
    <main className="app-container">
      <div className="glass-panel" style={{ padding: '2rem', maxWidth: 920, margin: '0 auto', width: '100%' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1.25rem' }}>
          {VALID_SLUGS.map((s) => (
            <Link
              key={s}
              href={`/legal/${s}`}
              className={`btn-secondary ${s === slug ? 'active' : ''}`}
              style={{ textDecoration: 'none' }}
            >
              {LEGAL_DOCS[s].shortLabel}
            </Link>
          ))}
        </div>

        <div
          style={{
            marginBottom: '1.25rem',
            padding: '0.85rem 1rem',
            borderRadius: '10px',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            background: 'rgba(16, 185, 129, 0.08)',
            color: '#a7f3d0',
            fontSize: '0.85rem'
          }}
        >
          <strong>Vlastník projektu (Sovereign Owner):</strong> {doc.owner.fullName} ({doc.owner.aliases}) ·{' '}
          {doc.owner.collective} · {doc.owner.jurisdiction} · Kontakt: {doc.owner.contactEmails[0]}
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginBottom: '0.75rem' }}>
          <span className="badge-chip badge-emerald">{doc.meta.code}</span>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
            Aktualizované: {doc.meta.lastUpdated}
          </span>
        </div>

        <h1 style={{ fontSize: '1.6rem', marginBottom: '1rem' }}>{doc.meta.title}</h1>
        <p style={{ color: '#e2e8f0', lineHeight: 1.75, marginBottom: '1.5rem' }}>{doc.content}</p>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link href="/" className="btn-secondary" style={{ textDecoration: 'none' }}>
            Späť na úvod
          </Link>
          <Link href="/workspace" className="btn-primary" style={{ textDecoration: 'none' }}>
            Otvoriť TRINITY Workspace
          </Link>
        </div>
      </div>
    </main>
  );
}
