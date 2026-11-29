import type { EmailAddress } from '@/types/email';
import { cn } from '@/lib/utils';
import { avatarColor, avatarInitial } from './sender-avatar';

type SenderAvatarProps = {
  sender: EmailAddress;
  className?: string;
};

export function SenderAvatar({ sender, className }: SenderAvatarProps) {
  return (
    <span
      aria-hidden
      style={{ backgroundColor: avatarColor(sender) }}
      className={cn('flex size-10 shrink-0 select-none items-center justify-center rounded-full text-base font-medium text-white', className)}
    >
      {avatarInitial(sender)}
    </span>
  );
}
