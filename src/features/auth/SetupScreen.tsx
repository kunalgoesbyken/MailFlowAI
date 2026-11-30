import { Button } from '@/components/ui/button';
import { DEMO_ENTRY_PATH } from '@/features/demo/is-demo';
import { SELF_HOSTING_URL } from '@/lib/links';
import { AuthCard } from './AuthCard';
import type { SetupVar } from './setup';

export function SetupScreen({ missing }: { missing: SetupVar[] }) {
  return (
    <AuthCard
      title="Finish setting up MailFlowAI"
      actions={
        <>
          <Button asChild>
            <a href={SELF_HOSTING_URL} target="_blank" rel="noopener noreferrer">
              Open the setup guide
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={DEMO_ENTRY_PATH}>Try the demo</a>
          </Button>
        </>
      }
    >
      <p>Signing in is off because this server is missing {missing.length === 1 ? 'a setting' : 'some settings'}. Add {missing.length === 1 ? 'it' : 'them'} to the environment of your host, then deploy again.</p>
      <ul className="flex flex-col gap-2" aria-label="Missing settings">
        {missing.map(({ key, env, purpose, buildTime }) => (
          <li key={key} className="rounded-lg bg-surface-muted px-3 py-2">
            <code className="font-mono text-ink">{env}</code>
            <span className="block">{purpose}</span>
            {buildTime && <span className="block">Set it before the build and rebuild after changing it.</span>}
          </li>
        ))}
      </ul>
    </AuthCard>
  );
}
