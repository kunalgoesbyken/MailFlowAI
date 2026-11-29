import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

export { formatDate, formatDateTime as formatFullDate } from "./format";
export { base64UrlToBytes } from "./base64";

const ELLIPSIS = "...";
const HIGH_SURROGATE_START = 0xd800;
const HIGH_SURROGATE_END = 0xdbff;

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      shadow: ["row-hover", "menu", "search"],
      text: ["title"],
      radius: ["dialog"],
      spacing: [
        "main-min",
        "list-min",
        "sender-min",
        "sender-max",
        "rail",
        "row",
        "row-tall",
        "compose-width",
        "compose-height",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const endsWithHighSurrogate = (text: string): boolean => {
  const code = text.charCodeAt(text.length - 1);
  return code >= HIGH_SURROGATE_START && code <= HIGH_SURROGATE_END;
};

export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength);
  return (endsWithHighSurrogate(cut) ? cut.slice(0, -1) : cut) + ELLIPSIS;
}

export function isWithinRange(date: Date, start?: Date, end?: Date): boolean {
  const time = new Date(date).getTime();
  if (start && time < start.getTime()) return false;
  return !(end && time > end.getTime());
}

export function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number,
): ((...args: Args) => void) & { cancel: () => void } {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const cancel = () => {
    if (timeoutId !== null) clearTimeout(timeoutId);
    timeoutId = null;
  };

  const debounced = (...args: Args) => {
    cancel();
    timeoutId = setTimeout(() => {
      timeoutId = null;
      func(...args);
    }, wait);
  };

  return Object.assign(debounced, { cancel });
}
