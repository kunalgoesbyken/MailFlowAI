import { useEffect, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, LogIn, LogOut, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store';
import { Logo } from '@/components/Logo';
import type { ViewType } from '@/types/email';
import { useFlowStore } from '@/features/flow/flow-store';
import { getModifierKey } from '@/features/flow/shortcuts';
import { isDemoMode } from '@/features/demo/is-demo';
import { signIn } from '@/features/accounts/sign-in';
import { exitDemo } from '@/features/demo/exit';
import { LabelsSection } from '@/features/labels/components/LabelsSection';
import { useProviderCapabilities } from '@/features/mail/useProviderCapabilities';
import { ComposeButton } from './ComposeButton';
import { MenuButton } from './MenuButton';
import { NavButton } from './NavButton';
import { formatBadge, navViewsIn, type NavView } from './nav';
import { useNavBadges } from './useNavBadges';
import { useThemeToggle } from './useThemeToggle';
import type { ShellNav } from './useShellNav';

const PLACEMENT_CLASSES = {
  inline: 'h-full',
  overlay: 'fixed inset-y-0 left-0 z-40 w-72 bg-surface',
  closed: 'hidden',
} as const;

type SidebarProps = Pick<ShellNav, 'placement' | 'isRail' | 'navRef' | 'toggleMenu' | 'closeOverlay'> & {
  isMobile: boolean;
};

function DemoFooter({ isRail, canSignIn }: { isRail: boolean; canSignIn: boolean }) {
  const userEmail = useAppStore((state) => state.user?.emailAddress);

  return (
    <div className="flex flex-col gap-1 pt-2">
      {userEmail && (
        <p className={cn('truncate pl-6 pr-3 text-xs text-ink-muted', isRail && 'hidden')}>{`Demo (${userEmail})`}</p>
      )}
      {canSignIn && <NavButton icon={LogIn} label="Sign in with Google" isRail={isRail} onClick={() => void signIn()} />}
      <NavButton icon={LogOut} label="Exit demo" isRail={isRail} onClick={() => void exitDemo()} />
    </div>
  );
}

export function Sidebar({ placement, isRail, navRef, toggleMenu, closeOverlay, isMobile }: SidebarProps) {
  const currentView = useAppStore((state) => state.currentView);
  const setCurrentView = useAppStore((state) => state.setCurrentView);
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);
  const openOverlay = useFlowStore((state) => state.openOverlay);
  const badges = useNavBadges();
  const capabilities = useProviderCapabilities();
  const mailViews = navViewsIn('mail', capabilities);
  const moreViews = navViewsIn('more', capabilities);
  const toolViews = navViewsIn('tools', capabilities);
  const isMoreActive = moreViews.some(({ id }) => id === currentView);
  const [isMoreOpen, setIsMoreOpen] = useState(false);

  useEffect(() => {
    if (isMoreActive) setIsMoreOpen(true);
  }, [isMoreActive]);
  const theme = useThemeToggle();

  const goTo = (view: ViewType): void => {
    setCurrentView(view);
    closeOverlay();
  };

  const renderView = ({ id, label, icon }: NavView): ReactNode => {
    const badge = badges[id];
    return (
      <NavButton
        key={id}
        icon={icon}
        label={label}
        isRail={isRail}
        isActive={currentView === id}
        onClick={() => goTo(id)}
        trailing={
          !!badge?.count && (
            <span className={cn('text-xs tabular-nums', badge.tone === 'attention' && 'text-warning-ink')}>{formatBadge(badge.count)}</span>
          )
        }
      />
    );
  };

  return (
    <aside
      ref={navRef}
      tabIndex={-1}
      aria-label="Mailboxes"
      className={cn(
        'flex shrink-0 flex-col overflow-y-auto pb-3 outline-none',
        PLACEMENT_CLASSES[placement],
        placement === 'inline' && 'bg-canvas',
        placement === 'inline' && (isRail ? 'w-rail' : 'w-64')
      )}
    >
      <div className={cn('flex h-16 shrink-0 items-center gap-1', isRail ? 'justify-center' : 'px-3')}>
        <MenuButton onClick={toggleMenu} className="max-md:hidden" />
        <div className={cn('min-w-0', isRail && 'hidden')}>
          <Logo withWordmark className="px-2 text-sm" />
        </div>
      </div>

      <div className={cn('flex flex-col pb-4', isRail ? 'items-center' : 'px-3')}>
        <ComposeButton isCompact={isRail} />
      </div>

      <nav className={cn('flex flex-col', isRail && 'items-center gap-1')}>
        {mailViews.map(renderView)}
        {moreViews.length > 0 && (
          <>
            <NavButton
              icon={isMoreOpen ? ChevronUp : ChevronDown}
              label="More"
              isRail={isRail}
              isExpanded={isMoreOpen}
              onClick={() => setIsMoreOpen((open) => !open)}
            />
            {isMoreOpen && moreViews.map(renderView)}
          </>
        )}
        {toolViews.map(renderView)}
      </nav>

      {isAuthenticated && (
        <div className={cn('flex min-h-24 flex-1 flex-col', isRail && 'hidden')}>
          <LabelsSection />
        </div>
      )}

      <div className={cn('mt-auto flex flex-col pt-3', isRail && 'items-center')}>
        <NavButton
          icon={Search}
          label="Commands"
          isRail={isRail}
          onClick={() => openOverlay('palette')}
          trailing={<kbd className="text-xs">{getModifierKey()} K</kbd>}
        />
        {isMobile && <NavButton icon={theme.icon} label={theme.label} isRail={isRail} onClick={theme.toggle} />}
        {isDemoMode() && <DemoFooter isRail={isRail} canSignIn={isMobile} />}
      </div>
    </aside>
  );
}
