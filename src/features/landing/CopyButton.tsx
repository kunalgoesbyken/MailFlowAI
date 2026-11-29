'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { COMPACT_CTA_CLASS } from './cta';
import { selfHost } from './content';

const RESET_MS = 1500;

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), RESET_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = (): void => {
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  };

  return (
    <div className="code__copy">
      <Button type="button" variant="outline" className={COMPACT_CTA_CLASS} onClick={copy} aria-label={`${selfHost.copy.idle} ${label}`}>
        {copied ? selfHost.copy.done : selfHost.copy.idle}
      </Button>
      <span className="visually-hidden" aria-live="polite">
        {copied ? selfHost.copy.done : ''}
      </span>
    </div>
  );
}
