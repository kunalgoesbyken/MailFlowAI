import { Chip } from '@/components/ui/chip';

type UnreadFilterButtonProps = {
  isUnread: boolean | undefined;
  onToggle: () => void;
};

export function UnreadFilterButton({ isUnread, onToggle }: UnreadFilterButtonProps) {
  return (
    <Chip pressed={!!isUnread} onClick={onToggle}>
      Unread
    </Chip>
  );
}
