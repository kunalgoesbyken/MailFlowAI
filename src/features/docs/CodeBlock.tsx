import { CopyButton } from '@/features/landing/CopyButton';

const LABELS = { code: 'code', plain: 'Diagram' };

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  const label = language ? `${language} ${LABELS.code}` : LABELS.plain;
  return (
    <div className="code" data-plain={language ? undefined : ''}>
      <pre tabIndex={0} aria-label={label}>
        <code>{code}</code>
      </pre>
      {language && <CopyButton text={code} label={label} />}
    </div>
  );
}
