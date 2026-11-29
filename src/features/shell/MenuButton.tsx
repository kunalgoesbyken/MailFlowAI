import { Menu } from 'lucide-react';
import { IconButton } from './IconButton';

type MenuButtonProps = {
  onClick: () => void;
  className?: string;
};

export function MenuButton({ onClick, className }: MenuButtonProps) {
  return <IconButton label="Main menu" icon={Menu} onClick={onClick} className={className} />;
}
