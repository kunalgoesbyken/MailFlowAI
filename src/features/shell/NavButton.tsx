import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';

type NavButtonProps = {
  icon: LucideIcon;
  label: string;
  isRail: boolean;
  isActive?: boolean;
  isExpanded?: boolean;
  trailing?: ReactNode;
  onClick: () => void;
};

export function NavButton({ icon: Icon, label, isRail, isActive = false, isExpanded, trailing, onClick }: NavButtonProps) {
  const button = (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      aria-expanded={isExpanded}
      className={cn(
        'flex items-center text-sm text-ink pointer-coarse:min-h-11',
        isRail ? 'h-8 w-14 justify-center rounded-full' : 'h-8 w-full gap-3 rounded-r-full pl-6 pr-3',
        isActive ? 'bg-selected font-bold' : 'hover:bg-hover'
      )}
    >
      <Icon aria-hidden className="size-5 shrink-0" />
      <span className={cn('min-w-0 flex-1 truncate text-left', isRail && 'sr-only')}>{label}</span>
      <span className={cn(isRail && 'sr-only')}>{trailing}</span>
    </button>
  );

  return isRail ? <Tooltip label={label}>{button}</Tooltip> : button;
}
