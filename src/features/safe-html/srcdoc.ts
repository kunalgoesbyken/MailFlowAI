import { QUOTE_ATTR } from './sanitize';

export type FrameTheme = 'light' | 'dark';

const contentSecurityPolicy = (allowRemoteImages: boolean): string =>
  [
    "default-src 'none'",
    `img-src data:${allowRemoteImages ? ' https: http:' : ''}`,
    "style-src 'unsafe-inline'",
    'font-src data:',
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

const baseCss = (theme: FrameTheme, showQuotes: boolean): string => `
:root { color-scheme: ${theme}; }
html, body { margin: 0; padding: 0; background: transparent; }
body { display: flow-root; color: CanvasText; font: 14px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; overflow-wrap: anywhere; overflow-x: auto; }
a { color: LinkText; }
img { max-width: 100%; height: auto; }
table { max-width: 100%; }
pre { white-space: pre-wrap; }
pre, code { background: color-mix(in srgb, CanvasText 8%, transparent); font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; }
blockquote { margin: 0 0 0 0.8ex; padding-left: 1ex; border-left: 2px solid color-mix(in srgb, CanvasText 25%, transparent); color: color-mix(in srgb, CanvasText 70%, transparent); }
blockquote blockquote blockquote { margin-left: 0; padding-left: 0; border-left: 0; }
${showQuotes ? '' : `[${QUOTE_ATTR}] { display: none !important; }`}
`;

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
