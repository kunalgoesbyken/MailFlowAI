import { Menu } from 'lucide-react';
import { IconButton } from '@/components/ui/icon-button';

type MenuButtonProps = {
  onClick: () => void;
  className?: string;
};

export function MenuButton({ onClick, className }: MenuButtonProps) {
  return <IconButton label="Main menu" icon={Menu} onClick={onClick} className={className} />;
}
