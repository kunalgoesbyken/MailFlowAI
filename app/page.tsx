import { DEMO_ENTRY_PATH, SIGN_IN_PATH } from '@/features/demo/is-demo';

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-neutral-50 px-6 text-center dark:bg-neutral-950">
      <h1 className="text-3xl font-semibold">MailFlowAI</h1>
      <p className="max-w-md text-neutral-600 dark:text-neutral-400">
        An email client with an AI assistant that triages, cleans up and drafts replies in your own voice.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <a
          href={DEMO_ENTRY_PATH}
          className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-neutral-50 hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200"
        >
          Try the demo
        </a>
        <a
          href={SIGN_IN_PATH}
          className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-900"
        >
          Sign in with Google
        </a>
      </div>
    </main>
  );
}
