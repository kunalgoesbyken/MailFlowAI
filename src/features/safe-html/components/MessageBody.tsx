import { useEffect, useMemo, useState } from 'react';
import { ImageOff, ShieldCheck } from 'lucide-react';
import { useTheme } from 'next-themes';
import type { Email, EmailAttachment } from '@/types/email';
import { useAppStore } from '@/store';
import { Button } from '@/components/ui/button';
import { plural } from '@/lib/plural';
import { MAX_HTML_CHARS, NO_INLINE_IMAGES, sanitizeEmailHtml, type InlineImages } from '../sanitize';
import { buildSrcdoc } from '../srcdoc';
import { useImagePrefs, useSenderImagesAllowed } from '../image-prefs';
import { inlineImageParts, loadInlineImages } from '../inline-images';
import { splitTextQuote } from '../text-quote';
import { senderLabel } from '../sender-label';
import { SafeHtmlFrame } from './SafeHtmlFrame';

const htmlToText = (html: string): string =>
  new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';

function QuoteToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <Button variant="ghost" size="sm" className="mt-1 px-2 text-neutral-600 dark:text-neutral-400" aria-expanded={open} onClick={onToggle}>
      {open ? 'Hide trimmed content' : 'Show trimmed content'}
    </Button>
  );
}

function TextBody({ text, note }: { text: string; note?: string }) {
  const [showQuote, setShowQuote] = useState(false);
  const { own, quoted } = useMemo(() => splitTextQuote(text), [text]);
  return (
    <div className="text-sm leading-relaxed">
      {note && <p className="mb-2 text-xs text-neutral-600 dark:text-neutral-400">{note}</p>}
      <div dir="auto" className="whitespace-pre-wrap [overflow-wrap:anywhere]">{showQuote ? text : own}</div>
      {quoted && <QuoteToggle open={showQuote} onToggle={() => setShowQuote((value) => !value)} />}
    </div>
  );
}

function useInlineImages(html: string, attachments?: EmailAttachment[]): InlineImages {
  const parts = useMemo(() => inlineImageParts(html, attachments), [html, attachments]);
  const [images, setImages] = useState<InlineImages>(NO_INLINE_IMAGES);

  useEffect(() => {
    if (!parts.length) return;
    let cancelled = false;
    void loadInlineImages(parts).then((loaded) => {
      if (!cancelled) setImages(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [parts]);

  return images;
}

type HtmlBodyProps = { html: string; sender: string; title: string; attachments?: EmailAttachment[] };

function HtmlBody({ html, sender, title, attachments }: HtmlBodyProps) {
  const account = useAppStore((state) => state.user?.emailAddress ?? null);
  const senderAllowed = useSenderImagesAllowed(account, sender);
  const allow = useImagePrefs((state) => state.allow);
  const revoke = useImagePrefs((state) => state.revoke);
  const { resolvedTheme } = useTheme();
  const [loadOnce, setLoadOnce] = useState(false);
  const [showQuotes, setShowQuotes] = useState(false);
  const allowRemoteImages = senderAllowed || loadOnce;
  const inlineImages = useInlineImages(html, attachments);

  const sanitized = useMemo(
    () => sanitizeEmailHtml(html, allowRemoteImages, inlineImages),
    [html, allowRemoteImages, inlineImages]
  );
  const paper = sanitized.hasCustomColors;
  const theme = resolvedTheme === 'dark' && !paper ? 'dark' : 'light';
  const srcDoc = useMemo(
    () => buildSrcdoc({ body: sanitized.body, theme, allowRemoteImages, showQuotes }),
    [sanitized.body, theme, allowRemoteImages, showQuotes]
  );

  const showImageChoice = sanitized.blockedImages > 0 && !allowRemoteImages;

  return (
    <div>
      {(sanitized.trackers > 0 || showImageChoice || senderAllowed) && (
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-neutral-100 px-3 py-1 text-xs text-neutral-700 dark:bg-neutral-900 dark:text-neutral-300">
          {sanitized.trackers > 0 && (
            <span className="flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
              {plural(sanitized.trackers, 'tracker')} blocked
            </span>
          )}
          {showImageChoice && (
            <>
              <span className="flex items-center gap-1">
                <ImageOff className="h-3.5 w-3.5" aria-hidden />
                {plural(sanitized.blockedImages, 'remote image')} hidden
              </span>
              <Button variant="ghost" size="sm" className="h-7 px-2 text-accent-700 dark:text-accent-400" onClick={() => setLoadOnce(true)}>
                Load images
              </Button>
              {account && (
                <Button variant="ghost" size="sm" className="h-7 px-2 text-accent-700 dark:text-accent-400" onClick={() => allow(account, sender)}>
                  Always load from {sender}
                </Button>
              )}
            </>
          )}
          {senderAllowed && account && (
            <span className="flex items-center gap-1">
              Images from {sender} load automatically
              <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => revoke(account, sender)}>
                Stop
              </Button>
            </span>
          )}
        </div>
      )}
      <SafeHtmlFrame srcDoc={srcDoc} title={title} paper={paper} />
      {sanitized.hasQuote && <QuoteToggle open={showQuotes} onToggle={() => setShowQuotes((value) => !value)} />}
    </div>
  );
}

export function MessageBody({ msg }: { msg: Email }) {
  const html = msg.bodyIsHtml ? msg.body : msg.htmlBody;
  const text = msg.bodyIsHtml ? null : msg.body;
  const fitsFrame = !!html && html.length <= MAX_HTML_CHARS;
  const oversizedText = useMemo(() => (html && !fitsFrame && text === null ? htmlToText(html) : null), [html, fitsFrame, text]);

  if (html && fitsFrame) {
    return (
      <HtmlBody
        key={msg.id}
        html={html}
        sender={msg.from.email}
        title={`Message from ${senderLabel(msg.from)}`}
        attachments={msg.attachments}
      />
    );
  }
  if (oversizedText !== null) {
    return <TextBody text={oversizedText} note="This message is too large to show with formatting, so it is shown as plain text." />;
  }
  return <TextBody text={text ?? ''} />;
}
