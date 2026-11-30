import { expect, type Locator, type Page, type Route } from '@playwright/test';

export const DEMO_PATH = '/app?demo=1';
export const LIVE_PATH = '/app?demo=0';
export const GMAIL_API = 'https://www.googleapis.com/gmail/v1/users/me/';
export const DESKTOP_MIN_WIDTH = 1024;
export const RAIL_MIN_WIDTH = 768;
export const RAIL_WIDTH_PX = 72;
export const SIDEBAR_WIDTH_PX = 256;
export const GUTTER_PX = 16;
export const FIXED_NOW = new Date('2026-06-15T10:00:00Z');
export const AA_TEXT = 4.5;
export const AA_LARGE_TEXT = 3;
export const AA_NON_TEXT = 3;
export const AAA_TEXT = 7;
export const TOUCH_TARGET_PX = 44;
export const POINTER_TARGET_PX = 24;
export const IOS_ZOOM_SAFE_FONT_PX = 16;
export const MAX_CLS = 0.1;
export const MOTION_EPSILON_MS = 10;

export type Size = { width: number; height: number };
export type Theme = 'light' | 'dark';

export const CORE_SIZES: Record<'mobile' | 'tablet' | 'laptop' | 'desktop', Size> = {
  mobile: { width: 375, height: 812 },
  tablet: { width: 768, height: 1024 },
  laptop: { width: 1280, height: 800 },
  desktop: { width: 1920, height: 1080 },
};

export const WIDTH_SWEEP = [320, 360, 375, 414, 600, 767, 768, 769, 1023, 1024, 1025, 1280, 1440, 1920, 2560];
export const LANDSCAPE_PHONE: Size = { width: 812, height: 375 };
export const THEMES: Theme[] = ['light', 'dark'];

export const sweepSize = (width: number): Size => ({
  width,
  height: width < 768 ? 812 : width < DESKTOP_MIN_WIDTH ? 1024 : width >= 1920 ? 1080 : 900,
});

export const BASE_USE = { serviceWorkers: 'block' as const, locale: 'en-US', timezoneId: 'UTC' };
export const TOUCH_USE = { ...BASE_USE, hasTouch: true, isMobile: true };

export const isDesktopWidth = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= DESKTOP_MIN_WIDTH;
export const hasSidebar = (page: Page): boolean => (page.viewportSize()?.width ?? 0) >= RAIL_MIN_WIDTH;
export const targetMinimum = (page: Page): number => (isDesktopWidth(page) ? POINTER_TARGET_PX : TOUCH_TARGET_PX);

export type Rect = { x: number; y: number; width: number; height: number; right: number; bottom: number };
export type Offender = { desc: string; detail: string };
export type OverflowReport = {
  viewportWidth: number;
  scrollX: number;
  html: { scrollWidth: number; clientWidth: number };
  body: { scrollWidth: number; clientWidth: number };
  offenders: Offender[];
};
export type FocusIndicator = { kind: 'outline' | 'shadow' | 'border' | 'none'; contrast: number };
export type FocusState = {
  key: string;
  desc: string;
  isBody: boolean;
  inDialog: boolean;
  indicator: FocusIndicator;
  obscuredBy: string | null;
  inViewport: boolean;
};
export type ContrastFinding = { desc: string; ratio: number; required: number; color: string; background: string };

type LayoutProbe = {
  overflow: () => OverflowReport;
  clippedText: () => Offender[];
  textOverlaps: () => Offender[];
  tapTargets: (min: number) => Offender[];
  coveredInteractive: (scope: string) => Offender[];
  coveredText: (rootSelector: string, coverSelector: string) => Offender[];
  focusState: () => FocusState;
  textContrast: (rootSelector: string, includeDisabled: boolean, minimum: number) => ContrastFinding[];
  placeholderContrast: () => ContrastFinding[];
  contrastOf: (selector: string) => ContrastFinding | null;
  lightSurfaces: () => Offender[];
  motion: () => Offender[];
  smallInputFonts: (min: number) => Offender[];
  domNodes: () => number;
  rectOf: (selector: string) => Rect | null;
  topAt: (x: number, y: number) => string;
  cls: () => number;
  firstFrame: () => { html: string; body: string; dark: boolean } | null;
};

declare global {
  interface Window {
    __layout: LayoutProbe;
    __cls: number;
    __firstFrame: { html: string; body: string; dark: boolean } | null;
  }
}

function installLayoutProbe(): void {
  const AA_TEXT_RATIO = 4.5;
  const MOTION_LIMIT_MS = 10;
  window.__cls = 0;
  window.__firstFrame = null;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
        if (!entry.hadRecentInput) window.__cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {
    window.__cls = -1;
  }

  const recordFirstFrame = (): void => {
    requestAnimationFrame(() => {
      if (window.__firstFrame || !document.body) return;
      window.__firstFrame = {
        html: getComputedStyle(document.documentElement).backgroundColor,
        body: getComputedStyle(document.body).backgroundColor,
        dark: document.documentElement.classList.contains('dark'),
      };
    });
  };
  if (document.body) recordFirstFrame();
  else {
    const watcher = new MutationObserver(() => {
      if (!document.body) return;
      watcher.disconnect();
      recordFirstFrame();
    });
    watcher.observe(document, { childList: true, subtree: true });
  }

  type Rgba = [number, number, number, number];
  const colorCache = new Map<string, Rgba>();
  let canvasContext: CanvasRenderingContext2D | null = null;

  const toRgba = (color: string): Rgba => {
    const cached = colorCache.get(color);
    if (cached) return cached;
    canvasContext ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const ctx = canvasContext!;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0)';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    const value: Rgba = [r, g, b, a / 255];
    colorCache.set(color, value);
    return value;
  };

  const blend = (top: Rgba, bottom: Rgba): Rgba => {
    const alpha = top[3] + bottom[3] * (1 - top[3]);
    if (alpha === 0) return [0, 0, 0, 0];
    const channel = (i: number): number => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha;
    return [channel(0), channel(1), channel(2), alpha];
  };

  const luminance = ([r, g, b]: Rgba): number => {
    const linear = (value: number): number => {
      const c = value / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  };

  const ratio = (a: Rgba, b: Rgba): number => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  };

  const cssColor = ([r, g, b, a]: Rgba): string => `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a.toFixed(2)})`;

  const canvasColor = (): Rgba => {
    const root = toRgba(getComputedStyle(document.documentElement).backgroundColor);
    if (root[3] > 0) return blend(root, [255, 255, 255, 1]);
    const body = document.body ? toRgba(getComputedStyle(document.body).backgroundColor) : root;
    return body[3] > 0 ? blend(body, [255, 255, 255, 1]) : [255, 255, 255, 1];
  };

  const backgroundOf = (el: Element | null): Rgba => {
    const layers: Rgba[] = [];
    for (let node: Element | null = el; node; node = node.parentElement) {
      const layer = toRgba(getComputedStyle(node).backgroundColor);
      if (layer[3] > 0) layers.push(layer);
      if (layer[3] >= 1) break;
    }
    return layers.reduceRight<Rgba>((under, layer) => blend(layer, under), canvasColor());
  };

  const opacityOf = (el: Element): number => {
    let value = 1;
    for (let node: Element | null = el; node; node = node.parentElement) value *= Number(getComputedStyle(node).opacity);
    return value;
  };

  const isShown = (el: Element): boolean => {
    const rect = el.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    return el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  };

  const isScreenReaderOnly = (el: Element): boolean => {
    for (let node: Element | null = el; node; node = node.parentElement) {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      if (style.position === 'absolute' && rect.width <= 1 && rect.height <= 1) return true;
      if (style.clipPath === 'inset(50%)' || style.clip === 'rect(0px, 0px, 0px, 0px)') return true;
    }
    return false;
  };

  const describe = (el: Element): string => {
    const id = el.id ? `#${el.id}` : '';
    const role = el.getAttribute('role');
    const label = el.getAttribute('aria-label') ?? el.getAttribute('placeholder') ?? el.getAttribute('title');
    const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 50);
    return `${el.tagName.toLowerCase()}${id}${role ? `[role=${role}]` : ''}${label ? `[${label.slice(0, 50)}]` : ''}${text ? ` "${text}"` : ''}`;
  };

  const toRect = (r: DOMRect): Rect => ({ x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom });

  const CLIPPING = new Set(['hidden', 'clip', 'auto', 'scroll']);
  const HARD_CLIPPING = new Set(['hidden', 'clip']);

  const clippingAncestors = (el: Element): Element[] => {
    const found: Element[] = [];
    for (let node: Element | null = el; node && node !== document.documentElement; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (CLIPPING.has(style.overflowX) || CLIPPING.has(style.overflowY)) found.push(node);
      if (style.position === 'fixed') break;
    }
    return found;
  };

  const intersect = (a: Rect, b: Rect): Rect | null => {
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    const right = Math.min(a.right, b.right);
    const bottom = Math.min(a.bottom, b.bottom);
    return right - x > 0 && bottom - y > 0 ? { x, y, right, bottom, width: right - x, height: bottom - y } : null;
  };

  const viewportRect = (): Rect => ({ x: 0, y: 0, width: innerWidth, height: innerHeight, right: innerWidth, bottom: innerHeight });

  const visibleRect = (el: Element, rect: Rect): Rect | null => {
    let current: Rect | null = intersect(rect, viewportRect());
    for (const ancestor of clippingAncestors(el)) {
      if (!current) return null;
      current = intersect(current, toRect(ancestor.getBoundingClientRect()));
    }
    return current;
  };

  const layerOf = (el: Element): Element => {
    for (let node: Element | null = el; node; node = node.parentElement) {
      const position = getComputedStyle(node).position;
      if (position === 'fixed' || position === 'sticky') return node;
    }
    return document.documentElement;
  };

  const textLeaves = (root: ParentNode = document.body): Element[] => {
    const leaves: Element[] = [];
    for (const el of Array.from(root.querySelectorAll('*'))) {
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'svg'].includes(el.tagName)) continue;
      if (hasOwnText(el) && isShown(el) && !isScreenReaderOnly(el)) leaves.push(el);
    }
    return leaves;
  };

  const textRect = (el: Element): Rect | null => {
    const range = document.createRange();
    const rects: DOMRect[] = [];
    for (const node of Array.from(el.childNodes)) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
      range.selectNodeContents(node);
      rects.push(...Array.from(range.getClientRects()));
    }
    if (!rects.length) return null;
    const x = Math.min(...rects.map((r) => r.left));
    const y = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return { x, y, right, bottom, width: right - x, height: bottom - y };
  };

  const INTERACTIVE =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="link"], [role="checkbox"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="switch"], [role="combobox"], [tabindex]:not([tabindex="-1"])';

  const isDisabled = (el: Element): boolean => !!el.closest('[disabled], [aria-disabled="true"], [data-disabled]');

  const hasOwnText = (el: Element): boolean =>
    Array.from(el.childNodes).some((node) => node.nodeType === Node.TEXT_NODE && !!node.textContent?.trim());

  const isInlineTextLink = (el: Element): boolean =>
    el.tagName === 'A' && getComputedStyle(el).display === 'inline' && !!el.parentElement && hasOwnText(el.parentElement);

  const coverOf = (el: Element, x: number, y: number): string | null => {
    const hit = document.elementFromPoint(x, y);
    if (!hit || el === hit || el.contains(hit) || hit.contains(el)) return null;
    return describe(hit);
  };

  const focusIndicator = (el: Element): FocusIndicator => {
    const style = getComputedStyle(el);
    const outlineWidth = parseFloat(style.outlineWidth);
    if (style.outlineStyle !== 'none' && outlineWidth >= 1) {
      const color = toRgba(style.outlineColor);
      if (color[3] > 0) {
        const offset = parseFloat(style.outlineOffset);
        const under = offset < 0 ? backgroundOf(el) : backgroundOf(el.parentElement);
        return { kind: 'outline', contrast: ratio(blend(color, under), under) };
      }
    }
    if (style.boxShadow && style.boxShadow !== 'none') {
      const shadowColor = style.boxShadow.match(/(rgba?|oklch|oklab|lab|lch|color)\([^)]*\)|#[0-9a-f]{3,8}/i)?.[0];
      const under = backgroundOf(el.parentElement);
      const color = shadowColor ? toRgba(shadowColor) : ([0, 0, 0, 0] as Rgba);
      if (color[3] > 0) return { kind: 'shadow', contrast: ratio(blend(color, under), under) };
    }
    const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
    let best = 0;
    for (const side of sides) {
      const width = parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`));
      if (width < 1) continue;
      const color = toRgba(style.getPropertyValue(`border-${side.toLowerCase()}-color`));
      if (color[3] === 0) continue;
      const under = backgroundOf(el.parentElement);
      best = Math.max(best, ratio(blend(color, under), under));
    }
    return best > 0 ? { kind: 'border', contrast: best } : { kind: 'none', contrast: 0 };
  };

  const pathKey = (el: Element): string => {
    const parts: string[] = [];
    for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
      const parent: Element | null = node.parentElement;
      const index = parent ? Array.from(parent.children).indexOf(node) : 0;
      parts.unshift(`${node.tagName.toLowerCase()}:${index}`);
    }
    return `${parts.join('>')}|${el.getAttribute('aria-label') ?? ''}`;
  };

  const requiredRatio = (el: Element): number => {
    const style = getComputedStyle(el);
    const size = parseFloat(style.fontSize);
    const bold = Number(style.fontWeight) >= 700;
    return size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
  };

  const contrastFinding = (el: Element, colorText: string, required: number): ContrastFinding => {
    const under = backgroundOf(el);
    const fg = toRgba(colorText);
    const visible = blend([fg[0], fg[1], fg[2], fg[3] * opacityOf(el)], under);
    return { desc: describe(el), ratio: ratio(visible, under), required, color: cssColor(visible), background: cssColor(under) };
  };

  const durationsMs = (value: string): number[] =>
    value.split(',').map((part) => {
      const trimmed = part.trim();
      return trimmed.endsWith('ms') ? parseFloat(trimmed) : parseFloat(trimmed) * 1000;
    });

  window.__layout = {
    overflow: () => {
      const offenders: Offender[] = [];
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        if (!isShown(el) || isScreenReaderOnly(el)) continue;
        const rect = el.getBoundingClientRect();
        if (rect.right <= innerWidth + 1 && rect.left >= -1) continue;
        const contained = clippingAncestors(el).some((ancestor) => {
          const box = ancestor.getBoundingClientRect();
          return box.right <= innerWidth + 1 && box.left >= -1;
        });
        if (!contained) offenders.push({ desc: describe(el), detail: `left=${Math.round(rect.left)} right=${Math.round(rect.right)} viewport=${innerWidth}` });
      }
      return {
        viewportWidth: innerWidth,
        scrollX: scrollX,
        html: { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth },
        body: { scrollWidth: document.body.scrollWidth, clientWidth: document.body.clientWidth },
        offenders: offenders.slice(0, 25),
      };
    },

    clippedText: () => {
      const offenders: Offender[] = [];
      for (const el of textLeaves()) {
        const box = textRect(el);
        if (!box) continue;
        for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
          const style = getComputedStyle(node);
          if (style.position === 'fixed' && node !== el) break;
          const clipsX = HARD_CLIPPING.has(style.overflowX);
          const clipsY = HARD_CLIPPING.has(style.overflowY);
          if (!clipsX && !clipsY) {
            if (CLIPPING.has(style.overflowX) || CLIPPING.has(style.overflowY)) break;
            continue;
          }
          if (style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none') break;
          const frame = node.getBoundingClientRect();
          const cutX = clipsX && (box.right > frame.right + 1 || box.x < frame.left - 1);
          const cutY = clipsY && (box.bottom > frame.bottom + 1 || box.y < frame.top - 1);
          if (cutX || cutY) {
            offenders.push({
              desc: describe(el),
              detail: `text ${Math.round(box.x)}..${Math.round(box.right)} x ${Math.round(box.y)}..${Math.round(box.bottom)} cut by ${describe(node)} ${Math.round(frame.left)}..${Math.round(frame.right)} x ${Math.round(frame.top)}..${Math.round(frame.bottom)}`,
            });
            break;
          }
        }
      }
      return offenders.slice(0, 25);
    },

    textOverlaps: () => {
      const boxes = textLeaves()
        .map((el) => ({ el, layer: layerOf(el), box: textRect(el) }))
        .map((item) => ({ ...item, box: item.box ? visibleRect(item.el, item.box) : null }))
        .filter((item): item is { el: Element; layer: Element; box: Rect } => !!item.box);
      const offenders: Offender[] = [];
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const a = boxes[i];
          const b = boxes[j];
          if (a.layer !== b.layer || a.el.contains(b.el) || b.el.contains(a.el)) continue;
          const overlap = intersect(a.box, b.box);
          if (overlap && overlap.width > 2 && overlap.height > 2) {
            offenders.push({ desc: `${describe(a.el)} x ${describe(b.el)}`, detail: `${Math.round(overlap.width)}x${Math.round(overlap.height)}px overlap` });
          }
        }
      }
      return offenders.slice(0, 25);
    },

    tapTargets: (min: number) => {
      const offenders: Offender[] = [];
      for (const el of Array.from(document.querySelectorAll(INTERACTIVE))) {
        if (!isShown(el) || isDisabled(el) || isScreenReaderOnly(el) || isInlineTextLink(el)) continue;
        const rect = el.getBoundingClientRect();
        if (!intersect(toRect(rect), viewportRect())) continue;
        if (rect.width + 0.5 < min || rect.height + 0.5 < min) {
          offenders.push({ desc: describe(el), detail: `${Math.round(rect.width)}x${Math.round(rect.height)}px < ${min}px` });
        }
      }
      return offenders;
    },

    coveredInteractive: (scope: string) => {
      const offenders: Offender[] = [];
      const roots = Array.from(document.querySelectorAll(scope));
      for (const el of roots.flatMap((root) => Array.from(root.querySelectorAll(INTERACTIVE)))) {
        if (!isShown(el) || isScreenReaderOnly(el)) continue;
        const box = visibleRect(el, toRect(el.getBoundingClientRect()));
        if (!box || box.width < 4 || box.height < 4) continue;
        const cover = coverOf(el, box.x + box.width / 2, box.y + box.height / 2);
        if (cover) offenders.push({ desc: describe(el), detail: `covered by ${cover}` });
      }
      return offenders.slice(0, 25);
    },

    coveredText: (rootSelector: string, coverSelector: string) => {
      const root = document.querySelector(rootSelector);
      const covers = Array.from(document.querySelectorAll(coverSelector));
      if (!root) return [{ desc: rootSelector, detail: 'root not found' }];
      const offenders: Offender[] = [];
      for (const el of textLeaves(root)) {
        const box = textRect(el);
        const shown = box ? visibleRect(el, box) : null;
        if (!shown) continue;
        for (const cover of covers) {
          if (cover.contains(el) || !isShown(cover)) continue;
          const overlap = intersect(shown, toRect(cover.getBoundingClientRect()));
          if (overlap && overlap.width > 1 && overlap.height > 1) {
            offenders.push({ desc: describe(el), detail: `${Math.round(overlap.width)}x${Math.round(overlap.height)}px under ${describe(cover)}` });
          }
        }
      }
      return offenders;
    },

    focusState: () => {
      const el = document.activeElement ?? document.body;
      const isBody = el === document.body || el === document.documentElement;
      const rect = toRect(el.getBoundingClientRect());
      const shown = visibleRect(el, rect);
      const obscuredBy = !isBody && shown ? coverOf(el, shown.x + shown.width / 2, shown.y + shown.height / 2) : null;
      return {
        key: isBody ? 'body' : pathKey(el),
        desc: describe(el),
        isBody,
        inDialog: !!el.closest('[role="dialog"], [role="alertdialog"]'),
        indicator: isBody ? { kind: 'none', contrast: 0 } : focusIndicator(el),
        obscuredBy,
        inViewport: rect.x >= -1 && rect.y >= -1 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1,
      };
    },

    textContrast: (rootSelector: string, includeDisabled: boolean, minimum: number) => {
      const root = document.querySelector(rootSelector) ?? document.body;
      const findings: ContrastFinding[] = [];
      for (const el of textLeaves(root)) {
        if (!includeDisabled && isDisabled(el)) continue;
        if (!visibleRect(el, toRect(el.getBoundingClientRect()))) continue;
        const finding = contrastFinding(el, getComputedStyle(el).color, minimum > 0 ? minimum : requiredRatio(el));
        if (finding.ratio < finding.required) findings.push(finding);
      }
      return findings;
    },

    placeholderContrast: () => {
      const findings: ContrastFinding[] = [];
      for (const el of Array.from(document.querySelectorAll('input[placeholder], textarea[placeholder]'))) {
        if (!isShown(el) || (el as HTMLInputElement).value) continue;
        const finding = contrastFinding(el, getComputedStyle(el, '::placeholder').color, AA_TEXT_RATIO);
        if (finding.ratio < finding.required) findings.push(finding);
      }
      return findings;
    },

    contrastOf: (selector: string) => {
      const el = document.querySelector(selector);
      return el ? contrastFinding(el, getComputedStyle(el).color, requiredRatio(el)) : null;
    },

    lightSurfaces: () => {
      const offenders: Offender[] = [];
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        if (!isShown(el) || el.querySelector('iframe') || ['IMG', 'VIDEO', 'CANVAS', 'IFRAME', 'svg'].includes(el.tagName)) continue;
        const own = toRgba(getComputedStyle(el).backgroundColor);
        if (own[3] < 0.5) continue;
        const rect = el.getBoundingClientRect();
        const shown = visibleRect(el, toRect(rect));
        if (!shown || shown.width * shown.height < 400) continue;
        const surface = blend(own, backgroundOf(el.parentElement));
        if (luminance(surface) > 0.6) offenders.push({ desc: describe(el), detail: `background ${cssColor(surface)} on ${Math.round(shown.width)}x${Math.round(shown.height)}px` });
      }
      return offenders.slice(0, 25);
    },

    motion: () => {
      const offenders: Offender[] = [];
      for (const animation of document.getAnimations()) {
        const timing = animation.effect?.getComputedTiming();
        const duration = Number(timing?.duration ?? 0);
        const target = (animation.effect as KeyframeEffect | null)?.target;
        if (animation.playState === 'running' && duration > MOTION_LIMIT_MS) {
          offenders.push({ desc: target ? describe(target) : 'unknown', detail: `${animation.constructor.name} ${Math.round(duration)}ms` });
        }
      }
      for (const el of Array.from(document.body.querySelectorAll('*'))) {
        if (!isShown(el)) continue;
        const style = getComputedStyle(el);
        const transition = Math.max(...durationsMs(style.transitionDuration));
        const animation = style.animationName !== 'none' ? Math.max(...durationsMs(style.animationDuration)) : 0;
        if (transition > MOTION_LIMIT_MS || animation > MOTION_LIMIT_MS) {
          offenders.push({ desc: describe(el), detail: `transition ${transition}ms animation ${animation}ms` });
        }
      }
      return offenders.slice(0, 25);
    },

    smallInputFonts: (min: number) => {
      const offenders: Offender[] = [];
      for (const el of Array.from(document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]), textarea, select, [contenteditable="true"]'))) {
        if (!isShown(el)) continue;
        const size = parseFloat(getComputedStyle(el).fontSize);
        if (size < min) offenders.push({ desc: describe(el), detail: `${size}px < ${min}px` });
      }
      return offenders;
    },

    domNodes: () => document.getElementsByTagName('*').length,

    rectOf: (selector: string) => {
      const el = document.querySelector(selector);
      return el ? toRect(el.getBoundingClientRect()) : null;
    },

    topAt: (x: number, y: number) => {
      const hit = document.elementFromPoint(x, y);
      return hit ? describe(hit) : 'nothing';
    },

    cls: () => window.__cls,

    firstFrame: () => window.__firstFrame,
  };
}

export async function installProbe(page: Page): Promise<void> {
  await page.addInitScript(installLayoutProbe);
}

const CORS_HEADERS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};

const json = (data: unknown, status = 200) => ({ status, contentType: 'application/json', headers: CORS_HEADERS, body: JSON.stringify(data) });

const chatStream = (text: string): string =>
  [
    { type: 'start', messageId: 'layout-msg' },
    { type: 'text-start', id: 'layout-text' },
    { type: 'text-delta', id: 'layout-text', delta: text },
    { type: 'text-end', id: 'layout-text' },
    { type: 'finish' },
  ]
    .map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`)
    .join('') + 'data: [DONE]\n\n';

type AiBody = { emails?: { id: string }[]; text?: string };

const AI_ANSWERS: Record<string, (body: AiBody) => unknown> = {
  triage: (body) => ({ results: (body.emails ?? []).map(({ id }) => ({ id, category: 'fyi' })) }),
  'smart-replies': () => ({ replies: ['Sounds good, thanks', 'Can we talk tomorrow?', 'Got it'] }),
  draft: () => ({ draft: 'Thanks for the note. I will get back to you by Friday.' }),
  improve: (body) => ({ text: body.text ?? '' }),
  cold: () => ({ verdicts: [] }),
};

export async function mockAi(page: Page): Promise<void> {
  await page.route('**/api/chat', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/event-stream', 'x-vercel-ai-ui-message-stream': 'v1' },
      body: chatStream('Here is a short summary of your inbox.'),
    })
  );
  await page.route('**/api/ai/**', (route) => {
    const name = new URL(route.request().url()).pathname.split('/').pop() ?? '';
    const answer = AI_ANSWERS[name];
    const body = (route.request().postDataJSON() ?? {}) as AiBody;
    return route.fulfill(answer ? json(answer(body)) : json({ error: 'AI is switched off in layout tests' }, 503));
  });
}

export type MockAttachment = { filename: string; mimeType: string; size: number };
export type MockMessage = {
  id: string;
  threadId?: string;
  from: string;
  to?: string;
  subject: string;
  body: string;
  html?: boolean;
  labels?: string[];
  minutesAgo?: number;
  attachments?: MockAttachment[];
  headers?: Record<string, string>;
};
export type MockLabel = { id: string; name: string; type: 'system' | 'user' };
export type MockMailbox = { account: string; messages: MockMessage[]; labels?: MockLabel[] };

const SYSTEM_LABEL_IDS = ['INBOX', 'SENT', 'UNREAD', 'STARRED', 'IMPORTANT', 'TRASH', 'SPAM', 'DRAFT'];

const b64 = (text: string): string => Buffer.from(text, 'utf8').toString('base64url');

const messageResource = (mailbox: MockMailbox, message: MockMessage, index: number) => {
  const minutes = message.minutesAgo ?? index * 7;
  const headers = [
    { name: 'From', value: message.from },
    { name: 'To', value: message.to ?? `Layout Tester <${mailbox.account}>` },
    { name: 'Subject', value: message.subject },
    { name: 'Date', value: new Date(FIXED_NOW.getTime() - minutes * 60_000).toUTCString() },
    { name: 'Message-ID', value: `<${message.id}@layout.test>` },
    ...Object.entries(message.headers ?? {}).map(([name, value]) => ({ name, value })),
  ];
  const textPart = { partId: '0', mimeType: message.html ? 'text/html' : 'text/plain', body: { data: b64(message.body), size: message.body.length } };
  const attachments = (message.attachments ?? []).map((file, i) => ({
    partId: String(i + 1),
    mimeType: file.mimeType,
    filename: file.filename,
    headers: [{ name: 'Content-Disposition', value: `attachment; filename="${file.filename}"` }],
    body: { attachmentId: `att-${message.id}-${i}`, size: file.size },
  }));
  return {
    id: message.id,
    threadId: message.threadId ?? message.id,
    labelIds: message.labels ?? ['INBOX'],
    snippet: message.body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 140),
    internalDate: String(FIXED_NOW.getTime() - minutes * 60_000),
    payload: attachments.length
      ? { mimeType: 'multipart/mixed', headers, parts: [textPart, ...attachments] }
      : { mimeType: textPart.mimeType, headers, body: textPart.body },
  };
};

export async function routeGmail(page: Page, mailbox: MockMailbox): Promise<void> {
  const labels: MockLabel[] = [...SYSTEM_LABEL_IDS.map((id) => ({ id, name: id, type: 'system' as const })), ...(mailbox.labels ?? [])];
  const indexOf = new Map(mailbox.messages.map((message, index) => [message.id, index]));
  let sequence = 0;

  const handle = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    const [resource, id, action, extra] = url.pathname.slice(new URL(GMAIL_API).pathname.length).split('/').map(decodeURIComponent);
    const method = request.method();
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS_HEADERS, body: '' });
    const find = (messageId: string) => mailbox.messages.find((message) => message.id === messageId);
    const resourceFor = (message: MockMessage) => messageResource(mailbox, message, indexOf.get(message.id) ?? 0);

    if (resource === 'profile') return route.fulfill(json({ emailAddress: mailbox.account, messagesTotal: mailbox.messages.length, historyId: '1' }));
    if (resource === 'labels' && method === 'GET') return route.fulfill(json({ labels }));
    if (resource === 'labels' && method === 'POST') {
      sequence += 1;
      const label: MockLabel = { id: `Label_new_${sequence}`, name: String(request.postDataJSON()?.name ?? 'new'), type: 'user' };
      labels.push(label);
      return route.fulfill(json(label));
    }
    if (resource === 'threads' && id) {
      const thread = mailbox.messages.filter((message) => (message.threadId ?? message.id) === id).map(resourceFor).reverse();
      return route.fulfill(thread.length ? json({ id, messages: thread }) : json({ error: { code: 404, message: 'Not found' } }, 404));
    }
    if (resource === 'messages' && !id && method === 'GET') {
      const wanted = url.searchParams.getAll('labelIds').flatMap((value) => value.split(',')).filter(Boolean);
      const matches = mailbox.messages.filter((message) => wanted.every((label) => (message.labels ?? ['INBOX']).includes(label)));
      const offset = Number(url.searchParams.get('pageToken') ?? '0');
      const size = Number(url.searchParams.get('maxResults') ?? '100');
      const slice = matches.slice(offset, offset + size);
      return route.fulfill(
        json({
          messages: slice.map((message) => ({ id: message.id, threadId: message.threadId ?? message.id })),
          ...(offset + size < matches.length ? { nextPageToken: String(offset + size) } : {}),
          resultSizeEstimate: matches.length,
        })
      );
    }
    if (resource === 'messages' && id === 'send') {
      sequence += 1;
      return route.fulfill(json({ id: `sent-${sequence}`, threadId: `sent-${sequence}`, labelIds: ['SENT'] }));
    }
    if (resource === 'messages' && id === 'batchModify') return route.fulfill({ status: 204, headers: CORS_HEADERS, body: '' });
    const message = id ? find(id) : undefined;
    if (resource === 'messages' && message && action === 'attachments' && extra) return route.fulfill(json({ data: b64('layout'), size: 6 }));
    if (resource === 'messages' && message && action === 'modify') {
      const payload = (request.postDataJSON() ?? {}) as { addLabelIds?: string[]; removeLabelIds?: string[] };
      const next = new Set(message.labels ?? ['INBOX']);
      for (const label of payload.removeLabelIds ?? []) next.delete(label);
      for (const label of payload.addLabelIds ?? []) next.add(label);
      message.labels = [...next];
      return route.fulfill(json({ id: message.id, threadId: message.threadId ?? message.id, labelIds: message.labels }));
    }
    if (resource === 'messages' && message) return route.fulfill(json(resourceFor(message)));
    if (resource === 'drafts') return route.fulfill(json({ id: 'draft-1' }));
    if (resource === 'watch' || resource === 'stop') return route.fulfill(json({}));
    return route.fulfill(json({ error: { code: 404, message: 'Not found' } }, 404));
  };

  await page.route(`${GMAIL_API}**`, handle);
}

export const emailRows = (page: Page): Locator => page.locator('#main-content').getByTestId('email-row');
export const rowOpener = (row: Locator): Locator => row.locator('[data-row-open]');
export const mainRegion = (page: Page): Locator => page.locator('#main-content');
export const sidebar = (page: Page): Locator => page.locator('aside').filter({ has: page.locator('nav') });
export const sidebarNav = (page: Page): Locator => sidebar(page).locator('nav');
export const menuButton = (page: Page): Locator => page.getByRole('button', { name: 'Main menu' });
export const themeToggle = (page: Page): Locator => page.getByRole('button', { name: /^Switch to (light|dark) theme$/ });
export const assistantPanel = (page: Page): Locator => page.getByRole('complementary', { name: 'Assistant' });
export const composeDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Compose email' });
export const paletteDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'Command palette' });
export const labelDialog = (page: Page): Locator => page.getByRole('dialog', { name: 'New label' });
export const threadHeading = (page: Page): Locator => mainRegion(page).locator('header h1');
export const toastRegion = (page: Page): Locator => page.locator('[data-sonner-toaster]');
export const startupNotice = (page: Page): Locator => page.locator('[data-sonner-toast]').filter({ hasText: 'still waiting for a reply' });

export async function waitForInbox(page: Page): Promise<void> {
  await expect(emailRows(page).first()).toBeVisible();
  await settle(page);
}

export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const isInViewport = (img: HTMLImageElement) => {
      const rect = img.getBoundingClientRect();
      return rect.bottom > 0 && rect.right > 0 && rect.top < innerHeight && rect.left < innerWidth;
    };
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images)
        .filter((img) => !img.complete && (img.loading !== 'lazy' || isInViewport(img)))
        .map(
          (img) =>
            new Promise((resolve) => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
            })
        )
    );
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

export async function waitForStartupNotice(page: Page): Promise<void> {
  await expect(startupNotice(page)).toBeVisible();
  await expect(startupNotice(page)).toBeHidden({ timeout: 15_000 });
}

export async function openDemo(page: Page, options: { theme?: Theme; size?: Size } = {}): Promise<void> {
  if (options.size) await page.setViewportSize(options.size);
  if (options.theme) await page.emulateMedia({ colorScheme: options.theme });
  await installProbe(page);
  await mockAi(page);
  await page.goto(DEMO_PATH);
  await waitForStartupNotice(page);
  await waitForInbox(page);
}

export async function openLiveMailbox(page: Page, mailbox: MockMailbox, options: { size?: Size; theme?: Theme } = {}): Promise<void> {
  if (options.size) await page.setViewportSize(options.size);
  if (options.theme) await page.emulateMedia({ colorScheme: options.theme });
  await installProbe(page);
  await mockAi(page);
  await routeGmail(page, mailbox);
  await page.addInitScript(() => {
    sessionStorage.setItem('gmail_access_token', 'layout-test-token');
    sessionStorage.setItem('gmail_token_timestamp', String(Date.now()));
  });
  await page.goto(LIVE_PATH);
  if (mailbox.messages.some((message) => (message.labels ?? ['INBOX']).includes('INBOX'))) await waitForInbox(page);
  else await expect(mainRegion(page)).toBeVisible();
}

export async function clickThemeToggle(page: Page): Promise<void> {
  const drawerNeeded = !hasSidebar(page);
  if (drawerNeeded) await openNavDrawer(page);
  await themeToggle(page).click();
  if (drawerNeeded) await page.keyboard.press('Escape');
}

export async function setAppTheme(page: Page, theme: Theme): Promise<void> {
  const isDark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));
  if ((await isDark()) !== (theme === 'dark')) await clickThemeToggle(page);
  await expect.poll(isDark).toBe(theme === 'dark');
  await settle(page);
}

export type ViewName = 'inbox' | 'sent' | 'cleanup' | 'waiting' | 'snoozed' | 'insights' | 'automations';

export const ALL_VIEWS: ViewName[] = ['inbox', 'sent', 'cleanup', 'waiting', 'snoozed', 'insights', 'automations'];

const VIEW_NAV: Record<ViewName, RegExp> = {
  inbox: /^Inbox/,
  sent: /^Sent/,
  cleanup: /^Cleanup/,
  waiting: /^Waiting on reply/,
  snoozed: /^Snoozed/,
  insights: /^Insights/,
  automations: /^Automations/,
};

export const viewReady = (page: Page, view: ViewName): Locator => {
  const main = mainRegion(page);
  const ready: Record<ViewName, Locator> = {
    inbox: emailRows(page).first(),
    sent: emailRows(page).first(),
    cleanup: main.getByRole('heading', { name: 'Inbox cleanup' }),
    waiting: main.getByRole('region', { name: 'Waiting on reply' }).or(main.getByText('Could not load this list')),
    snoozed: main.getByRole('region', { name: 'Snoozed' }).or(main.getByText('Could not load snoozed emails')),
    insights: main.getByRole('heading', { name: 'Insights' }),
    automations: main.getByRole('heading', { name: 'Rules' }),
  };
  return ready[view];
};

export async function runCommand(page: Page, title: string): Promise<void> {
  await openPalette(page);
  await paletteDialog(page).getByRole('combobox').fill(title);
  await expect(paletteDialog(page).getByRole('option').first()).toContainText(title);
  await page.keyboard.press('Enter');
  await expect(paletteDialog(page)).toBeHidden();
}

export async function openNavDrawer(page: Page): Promise<void> {
  if (!(await sidebar(page).isVisible())) await menuButton(page).click();
  await expect(sidebar(page)).toBeVisible();
}

export async function gotoView(page: Page, view: ViewName): Promise<void> {
  if (!hasSidebar(page)) await openNavDrawer(page);
  await sidebarNav(page).getByRole('button', { name: VIEW_NAV[view] }).click();
  await expect(viewReady(page, view)).toBeVisible();
  await settle(page);
}

export async function openPalette(page: Page): Promise<void> {
  await page.keyboard.press('Control+k');
  await expect(paletteDialog(page)).toBeVisible();
  await expect(paletteDialog(page).getByRole('combobox')).toBeFocused();
}

export async function openCompose(page: Page): Promise<Locator> {
  const trigger = hasSidebar(page)
    ? page.locator('aside').getByRole('button', { name: /^Compose/ })
    : page.getByRole('button', { name: 'Compose', exact: true });
  await trigger.click();
  await expect(composeDialog(page)).toBeVisible();
  return trigger;
}

export async function openThread(page: Page, index = 0): Promise<string> {
  const row = emailRows(page).nth(index);
  await row.click();
  await expect(threadHeading(page)).toBeVisible();
  await settle(page);
  return (await threadHeading(page).textContent()) ?? '';
}

export async function openAssistant(page: Page): Promise<void> {
  if (!(await assistantPanel(page).isVisible())) await page.getByRole('button', { name: 'Toggle assistant' }).click();
  await expect(assistantPanel(page)).toBeVisible();
}

export async function closeAssistant(page: Page): Promise<void> {
  if (await assistantPanel(page).isVisible()) await assistantPanel(page).getByRole('button', { name: 'Close assistant' }).click();
  await expect(assistantPanel(page)).toBeHidden();
}

export async function openLabelDialog(page: Page): Promise<void> {
  await runCommand(page, 'Create label');
  await expect(labelDialog(page)).toBeVisible();
}

export const probe = {
  overflow: (page: Page) => page.evaluate(() => window.__layout.overflow()),
  clippedText: (page: Page) => page.evaluate(() => window.__layout.clippedText()),
  textOverlaps: (page: Page) => page.evaluate(() => window.__layout.textOverlaps()),
  tapTargets: (page: Page, min: number) => page.evaluate((value) => window.__layout.tapTargets(value), min),
  coveredInteractive: (page: Page, scope = 'body') => page.evaluate((value) => window.__layout.coveredInteractive(value), scope),
  coveredText: (page: Page, root: string, cover: string) => page.evaluate(([r, c]) => window.__layout.coveredText(r, c), [root, cover] as const),
  focusState: (page: Page) => page.evaluate(() => window.__layout.focusState()),
  textContrast: (page: Page, root = 'body', includeDisabled = false, minimum = 0) =>
    page.evaluate(([r, d, m]) => window.__layout.textContrast(r, d, m), [root, includeDisabled, minimum] as const),
  placeholderContrast: (page: Page) => page.evaluate(() => window.__layout.placeholderContrast()),
  lightSurfaces: (page: Page) => page.evaluate(() => window.__layout.lightSurfaces()),
  motion: (page: Page) => page.evaluate(() => window.__layout.motion()),
  smallInputFonts: (page: Page, min: number) => page.evaluate((value) => window.__layout.smallInputFonts(value), min),
  domNodes: (page: Page) => page.evaluate(() => window.__layout.domNodes()),
  topAt: (page: Page, x: number, y: number) => page.evaluate(([px, py]) => window.__layout.topAt(px, py), [x, y] as const),
  cls: (page: Page) => page.evaluate(() => window.__layout.cls()),
  firstFrame: (page: Page) => page.evaluate(() => window.__firstFrame),
};

export async function rectOf(locator: Locator): Promise<Rect> {
  const box = await locator.boundingBox();
  expect(box, 'element has a layout box').not.toBeNull();
  const { x, y, width, height } = box!;
  return { x, y, width, height, right: x + width, bottom: y + height };
}

export async function expectNoHorizontalOverflow(page: Page, context: string): Promise<void> {
  const report = await probe.overflow(page);
  expect.soft(report.html.scrollWidth, `${context}: html scrollWidth ${report.html.scrollWidth} vs clientWidth ${report.html.clientWidth}`).toBeLessThanOrEqual(report.html.clientWidth);
  expect.soft(report.body.scrollWidth, `${context}: body scrollWidth ${report.body.scrollWidth} vs clientWidth ${report.body.clientWidth}`).toBeLessThanOrEqual(report.body.clientWidth);
  expect.soft(report.scrollX, `${context}: window scrolled sideways`).toBe(0);
  expect.soft(report.offenders, `${context}: elements past the viewport edge`).toEqual([]);
}

export const SCOPES = {
  page: 'body',
  compose: '[role="dialog"][aria-label="Compose email"]',
  modal: '[role="dialog"][data-state="open"]',
  assistant: 'aside[aria-label="Assistant"]',
};

export async function expectCleanLayout(page: Page, context: string, scope: string = SCOPES.page): Promise<void> {
  await expectNoHorizontalOverflow(page, context);
  expect.soft(await probe.clippedText(page), `${context}: clipped text`).toEqual([]);
  expect.soft(await probe.textOverlaps(page), `${context}: overlapping text`).toEqual([]);
  expect.soft(await probe.coveredInteractive(page, scope), `${context}: controls covered by another layer`).toEqual([]);
}

export type TabWalk = { stops: FocusState[]; wrapped: boolean };

export async function resetFocus(page: Page): Promise<void> {
  await page.evaluate(() => {
    const anchor = document.createElement('span');
    anchor.tabIndex = -1;
    document.body.prepend(anchor);
    anchor.focus();
    anchor.remove();
    window.getSelection()?.removeAllRanges();
  });
}

export async function tabWalk(page: Page, options: { reverse?: boolean; max?: number } = {}): Promise<TabWalk> {
  const key = options.reverse ? 'Shift+Tab' : 'Tab';
  const max = options.max ?? 300;
  const stops: FocusState[] = [];
  for (let i = 0; i < max; i += 1) {
    await page.keyboard.press(key);
    const state = await probe.focusState(page);
    if (state.isBody) {
      if (stops.length) return { stops, wrapped: true };
      continue;
    }
    if (stops.length && state.key === stops[0].key) return { stops, wrapped: true };
    stops.push(state);
  }
  return { stops, wrapped: false };
}

export async function decodedLuminance(page: Page, png: Buffer): Promise<number> {
  return page.evaluate(async (data) => {
    const img = new Image();
    img.src = `data:image/png;base64,${data}`;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, img.width, img.height).data;
    let total = 0;
    for (let i = 0; i < pixels.length; i += 4) total += (0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2]) / 255;
    return total / (pixels.length / 4);
  }, png.toString('base64'));
}

export const sender = (name: string, address: string): string => `${name} <${address}>`;

export const plainMessages = (count: number, prefix = 'msg'): MockMessage[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix}-${i}`,
    from: sender(`Sender ${i}`, `sender${i}@layout.example`),
    subject: `Weekly update number ${i}`,
    body: `Status for item ${i}. Everything is on track and the next review is on Friday.`,
    labels: i % 3 === 0 ? ['INBOX', 'UNREAD'] : ['INBOX'],
  }));
