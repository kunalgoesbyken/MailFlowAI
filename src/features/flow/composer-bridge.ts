import type { KeyboardEvent } from 'react';
import { findExpansion } from './snippets';
import { useSnippetsStore } from './snippets-store';

let activeComposer: HTMLTextAreaElement | null = null;

const EXPANSION_DELIMITERS = new Map([
  [' ', ' '],
  ['Enter', '\n'],
]);

export const setActiveComposer = (element: HTMLTextAreaElement | null): void => {
  activeComposer = element;
};

const insertText = (element: HTMLTextAreaElement, start: number, end: number, text: string): void => {
  element.setRangeText(text, start, end, 'end');
  element.dispatchEvent(new Event('input', { bubbles: true }));
};

export const insertIntoComposer = (text: string): boolean => {
  if (!activeComposer) return false;
  activeComposer.focus();
  insertText(activeComposer, activeComposer.selectionStart, activeComposer.selectionEnd, text);
  return true;
};

export const expandSnippetOnKey = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
  const delimiter = EXPANSION_DELIMITERS.get(event.key);
  if (delimiter === undefined) return;
  if (event.metaKey || event.ctrlKey || event.altKey || event.nativeEvent.isComposing) return;

  const element = event.currentTarget;
  if (element.selectionStart !== element.selectionEnd) return;

  const match = findExpansion(element.value, element.selectionStart, useSnippetsStore.getState().snippets);
  if (!match) return;

  event.preventDefault();
  insertText(element, match.start, element.selectionStart, `${match.snippet.body}${delimiter}`);
};
