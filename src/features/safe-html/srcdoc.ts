import { QUOTE_ATTR } from './sanitize';

export type FrameTheme = 'light' | 'dark';

type Palette = { text: string; muted: string; link: string; border: string; code: string };

const PALETTES: Record<FrameTheme, Palette> = {
  light: { text: '#18181b', muted: '#71717a', link: '#2563eb', border: '#d4d4d8', code: '#f4f4f5' },
  dark: { text: '#e4e4e7', muted: '#a1a1aa', link: '#60a5fa', border: '#3f3f46', code: '#27272a' },
};

const contentSecurityPolicy = (allowRemoteImages: boolean): string =>
  [
    "default-src 'none'",
    `img-src data:${allowRemoteImages ? ' https: http:' : ''}`,
    "style-src 'unsafe-inline'",
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

const baseCss = (theme: FrameTheme, showQuotes: boolean): string => {
  const palette = PALETTES[theme];
  return `
:root { color-scheme: ${theme}; }
html, body { margin: 0; padding: 0; background: transparent; }
body { display: flow-root; color: ${palette.text}; font: 14px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow-wrap: anywhere; overflow-x: auto; }
a { color: ${palette.link}; }
img { max-width: 100%; height: auto; }
table { max-width: 100%; }
pre { white-space: pre-wrap; }
pre, code { background: ${palette.code}; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; }
blockquote { margin: 0 0 0 0.8ex; padding-left: 1ex; border-left: 2px solid ${palette.border}; color: ${palette.muted}; }
blockquote blockquote blockquote { margin-left: 0; padding-left: 0; border-left: 0; }
${showQuotes ? '' : `[${QUOTE_ATTR}] { display: none !important; }`}
`;
};

export const buildSrcdoc = ({
  body,
  theme,
  allowRemoteImages,
  showQuotes,
}: {
  body: string;
  theme: FrameTheme;
  allowRemoteImages: boolean;
  showQuotes: boolean;
}): string =>
  `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(allowRemoteImages)}"><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1"><style>${baseCss(theme, showQuotes)}</style></head><body dir="auto">${body}</body></html>`;
