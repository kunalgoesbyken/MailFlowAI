import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { formatCount } from '@/lib/format';
import { LOCAL_AI_DOCS_URL } from '../constants';
import { LOCAL_AI_COPY } from '../copy';
import { useLocalAi } from '../useLocalAi';

const PERCENT_MAX = 100;

export function LocalAiPanel() {
  const { status, progress, error, download } = useLocalAi();

  if (status === 'checking') {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
        <Spinner />
        {LOCAL_AI_COPY.checking}
      </p>
    );
  }

  if (status === 'unsupported') {
    return (
      <Notice variant="info" className="flex-wrap gap-x-2 rounded-lg">
        <span>{LOCAL_AI_COPY.unsupported}.</span>
        <a href={LOCAL_AI_DOCS_URL} target="_blank" rel="noopener noreferrer" className="text-accent-600 underline">
          {LOCAL_AI_COPY.learnMore}
        </a>
      </Notice>
    );
  }

  if (status === 'ready') {
    return (
      <Notice variant="success" className="rounded-lg">
        {LOCAL_AI_COPY.ready}
      </Notice>
    );
  }

  const percent = progress === null ? null : Math.round(progress * PERCENT_MAX);

  return (
    <div className="flex flex-col gap-3">
      {error && <Notice variant="error" className="rounded-lg">{error}</Notice>}
      {status === 'downloading' ? (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-sm text-ink-muted">
            {LOCAL_AI_COPY.downloading}
          </p>
          {percent === null ? (
            <Button variant="outline" size="sm" className="self-start" onClick={() => void download()}>
              Show progress
            </Button>
          ) : (
            <>
              <Progress value={percent} max={PERCENT_MAX} aria-label={LOCAL_AI_COPY.downloadLabel} />
              <p className="text-xs tabular-nums text-ink-muted">{formatCount(percent)}%</p>
            </>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-ink-muted">{LOCAL_AI_COPY.needsDownload}</p>
          <Button className="self-start" onClick={() => void download()}>
            {LOCAL_AI_COPY.downloadButton}
          </Button>
        </>
      )}
    </div>
  );
}
