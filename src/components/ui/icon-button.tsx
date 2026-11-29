import type { ComponentProps } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip } from '@/components/ui/tooltip';

const BUTTON_SIZE = { sm: 'iconSm', md: 'icon' } as const;

type IconButtonProps = Omit<ComponentProps<typeof Button>, 'children' | 'size' | 'asChild' | 'aria-label'> & {
  label: string;
  icon: LucideIcon;
  size?: keyof typeof BUTTON_SIZE;
};

export function IconButton({ label, icon: Icon, size = 'md', variant = 'ghost', ...props }: IconButtonProps) {
  return (
    <Tooltip label={label}>
      <Button variant={variant} size={BUTTON_SIZE[size]} aria-label={label} {...props}>
        <Icon aria-hidden />
      </Button>
    </Tooltip>
  );
}
