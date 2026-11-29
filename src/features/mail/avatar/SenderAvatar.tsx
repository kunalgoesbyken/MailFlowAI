import type { EmailAddress } from '@/types/email';
import { senderInitial } from '@/lib/sender';
import { Avatar } from '@/components/ui/avatar';
import { avatarColor } from './sender-avatar';

type SenderAvatarProps = {
  sender: EmailAddress;
  className?: string;
};

export function SenderAvatar({ sender, className }: SenderAvatarProps) {
  return <Avatar initial={senderInitial(sender)} color={avatarColor(sender)} className={className} />;
}
