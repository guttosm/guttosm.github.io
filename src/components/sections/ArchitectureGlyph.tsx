type Glyph = 'api' | 'worker' | 'broker' | 'database';

export function ArchitectureGlyph({ kind }: { kind: Glyph }) {
  return (
    <svg className={'architecture-glyph glyph-' + kind} viewBox="0 0 64 64" aria-hidden="true" fill="none" strokeLinejoin="round" strokeLinecap="round">
      {kind === 'api' && (
        <>
          <path className="glyph-right" d="m6 16 8-7h42l4 3v34l-8 8H9l-3-3Z" />
          <path className="glyph-top" d="m7 16 8-7h41l-7 7Z" />
          <rect className="glyph-left" x="5" y="16" width="47" height="38" rx="4" />
          <rect className="glyph-bay" x="9" y="20" width="39" height="24" rx="2" />
          <path className="glyph-etch" d="m21 27-5 5 5 5m15-10 5 5-5 5m-5-12-5 15" />
          <path className="glyph-etch" d="M12 49h9" /><circle cx="43" cy="49" r="1.8" fill="currentColor" />
        </>
      )}
      {kind === 'worker' && (
        <>
          <path className="glyph-right" d="m5 22 23-13 29 15v17L34 55 5 40Z" />
          <path className="glyph-left" d="m5 22 29 15v18L5 40Z" />
          <path className="glyph-top" d="m5 22 23-13 29 15-23 13Z" />
          <path className="glyph-bay" d="m16 22 12-7 17 9-12 7Z" />
          <path className="glyph-etch" d="m22 21 7 4 7-4M11 32l13 7m17 2 9-5" />
          <path className="glyph-etch" d="m9 43-4 3m12 1-4 3m12 1-4 3m16 2 4 3m4-8 4 3m4-8 4 3" />
        </>
      )}
      {kind === 'broker' && (
        <>
          <path d="M14 13 25 6h26v39l-10 8H14Z" className="glyph-right" />
          <rect x="12" y="12" width="30" height="42" rx="3" className="glyph-left" />
          {[18, 29, 40].map((y) => (
            <g key={y}>
              <rect x="15" y={y} width="24" height="7" rx="1.5" className="glyph-bay" />
              <path d={'M18 ' + (y + 3.5) + 'h9'} className="glyph-etch" />
              <circle cx="35" cy={y + 3.5} r="1.6" fill="var(--cyan)" stroke="none" />
            </g>
          ))}
          <path d="M27 54v5m-9 0h18" className="glyph-etch" />
        </>
      )}
      {kind === 'database' && (
        <>
          <path className="glyph-right" d="M9 16h46v31c0 8-11 13-23 13S9 55 9 47Z" />
          <path className="glyph-left" d="M9 16h46v11c0 7-11 12-23 12S9 34 9 27Z" />
          <ellipse className="glyph-top" cx="32" cy="16" rx="23" ry="10" />
          <ellipse className="glyph-bay" cx="32" cy="16" rx="13" ry="4.5" />
          <path className="glyph-etch" d="M10 38c3 5 12 9 22 9s19-4 22-9" />
          <path d="M15 29l7 3m-7 16 7 3" />
          <circle cx="47" cy="47" r="2" fill="currentColor" stroke="none" />
        </>
      )}
    </svg>
  );
}
