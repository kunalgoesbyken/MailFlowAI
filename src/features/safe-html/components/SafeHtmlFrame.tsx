import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const FRAME_SANDBOX = 'allow-same-origin allow-popups allow-popups-to-escape-sandbox';
const INITIAL_HEIGHT_PX = 120;
const MAX_HEIGHT_PX = 30_000;
const SRCDOC_URL = 'about:srcdoc';
const LOADED_STATE = 'complete';

type SafeHtmlFrameProps = {
  srcDoc: string;
  title: string;
  paper: boolean;
};

export function SafeHtmlFrame({ srcDoc, title, paper }: SafeHtmlFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT_PX);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let observer: ResizeObserver | null = null;

    const measure = () => {
      const body = frame.contentDocument?.body;
      if (body) setHeight(Math.min(Math.ceil(body.scrollHeight), MAX_HEIGHT_PX));
    };

    const handleLoad = () => {
      observer?.disconnect();
      const body = frame.contentDocument?.body;
      if (!body) return;
      measure();
      observer = new ResizeObserver(measure);
      observer.observe(body);
    };

    frame.addEventListener('load', handleLoad);
    const loaded = frame.contentDocument;
    if (loaded?.URL === SRCDOC_URL && loaded.readyState === LOADED_STATE) handleLoad();
    return () => {
      frame.removeEventListener('load', handleLoad);
      observer?.disconnect();
    };
  }, [srcDoc]);

  return (
    <div className={cn(paper && 'rounded-md bg-paper p-3')}>
      <iframe
        ref={frameRef}
        title={title}
        srcDoc={srcDoc}
        sandbox={FRAME_SANDBOX}
        referrerPolicy="no-referrer"
        style={{ height }}
        className="block w-full border-0"
      />
    </div>
  );
}
