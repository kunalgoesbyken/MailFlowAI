import type { ReactNode } from 'react';
import { GitHubMark } from './GitHubMark';
import { REPO_URL } from './content';

export function GitHubLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <a className={className} href={REPO_URL}>
      <GitHubMark />
      {children}
    </a>
  );
}
