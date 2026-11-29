import type { ReactNode } from 'react';
import type { UseFormRegister } from 'react-hook-form';
import { Input } from '@/components/ui/input';
import type { EmailForm } from './compose-schema';

export const FIELD_CLASS = 'h-10 min-w-0 flex-1 rounded-none border-0 bg-transparent px-4 pointer-coarse:text-base';

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-1 border-b border-neutral-200 pr-2 dark:border-neutral-800">{children}</div>;
}

export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="px-4 py-1 text-xs text-error-ink">
      {message}
    </p>
  );
}

type RecipientFieldProps = {
  name: 'to' | 'cc' | 'bcc';
  label: string;
  register: UseFormRegister<EmailForm>;
  error?: string;
  trailing?: ReactNode;
};

export function RecipientField({ name, label, register, error, trailing }: RecipientFieldProps) {
  const errorId = `compose-${name}-error`;
  return (
    <>
      <FieldRow>
        <Input
          {...register(name)}
          type="text"
          inputMode="email"
          autoComplete="off"
          spellCheck={false}
          placeholder={label}
          aria-label={label}
          aria-invalid={!!error}
          aria-describedby={error ? errorId : undefined}
          className={FIELD_CLASS}
        />
        {trailing}
      </FieldRow>
      <FieldError id={errorId} message={error} />
    </>
  );
}
