import { useLayoutEffect, useRef, type RefObject } from 'react';
import { isFocusIdle } from '@/lib/focus';
import { rememberOpenedRow } from '../row-focus';

export function useOpenedThread(emailId: string): RefObject<HTMLHeadingElement | null> {
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    rememberOpenedRow(emailId);
    if (isFocusIdle()) heading.current?.focus();
  }, [emailId]);

  return heading;
}
