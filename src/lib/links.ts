export const REPO_URL = 'https://github.com/kunalgoesbyken/MailFlowAI';
export const repoFile = (path: string): string => `${REPO_URL}/blob/HEAD/${path}`;
export const SELF_HOSTING_URL = repoFile('docs/self-hosting.md');
