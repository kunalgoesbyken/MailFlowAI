'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { ask } from './content';
import { usePrefersReducedMotion } from './reduced-motion';

const TYPE_MS = 45;
const REST_MS = 2400;
const SELECT_MS = 650;
const VISIBLE_RATIO = 0.6;
const TONES = 4;

type Phase = 'typing' | 'resting' | 'selected';

const PROMPTS = ask.prompts.map((prompt) => ({ ...prompt, glyphs: Array.from(prompt.text) }));

const delayOf = (phase: Phase): number => (phase === 'typing' ? TYPE_MS : phase === 'resting' ? REST_MS : SELECT_MS);

export function AskPrompt() {
  const boxRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState<number | null>(null);
  const [phase, setPhase] = useState<Phase>('resting');
  const animate = visible && !reduced;
  const prompt = PROMPTS[index];
  const shown = typed ?? prompt.glyphs.length;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: VISIBLE_RATIO });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!animate) return;
    const timer = setTimeout(() => {
      if (phase === 'typing' && shown < prompt.glyphs.length) {
        setTyped(shown + 1);
        return;
      }
      if (phase === 'typing') setPhase('resting');
      else if (phase === 'resting') setPhase('selected');
      else {
        setIndex((index + 1) % PROMPTS.length);
        setTyped(0);
        setPhase('typing');
      }
    }, delayOf(phase));
    return () => clearTimeout(timer);
  }, [animate, phase, shown, index, prompt.glyphs.length]);

  return (
    <>
      <div className="prompt" ref={boxRef} aria-hidden="true">
        <span className="prompt__chip" key={index} data-tone={index % TONES}>
          {prompt.chip}
        </span>
        <p className="prompt__text">
          <span className={cn('prompt__typed', phase === 'selected' && 'prompt__typed--selected')}>{prompt.glyphs.slice(0, shown).join('')}</span>
          <span className="prompt__caret" data-hidden={phase === 'selected' ? '' : undefined} />
        </p>
      </div>
      <ul className="visually-hidden" aria-label={ask.inputLabel}>
        {PROMPTS.map((item) => (
          <li key={item.text}>{item.text}</li>
        ))}
      </ul>
    </>
  );
}
