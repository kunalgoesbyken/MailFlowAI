'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';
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
    <>
      <IconButton
        label={`${selfHost.copy.idle} ${label}`}
        icon={copied ? Check : Copy}
        onClick={copy}
        className="code__copy"
        data-copied={copied ? '' : undefined}
      />
      <span className="visually-hidden" role="status" aria-live="polite">
        {copied ? selfHost.copy.done : ''}
      </span>
    </>
  );
}
