import { useAppStore } from '@/store';
import type { Email } from '@/types/email';
import { isFolder } from '@/types/email';
import { loadMore } from '../mailbox';
import { EmailDetail } from '../detail/EmailDetail';
import { EmailList } from './EmailList';

export function MailboxView({ emails }: { emails: Email[] }) {
  const view = useAppStore((state) => state.currentView);
  const selectedEmailId = useAppStore((state) => state.selectedEmailId);
  const isSearchMode = useAppStore((state) => state.search.isSearchMode);
  const pagination = useAppStore((state) => state.pagination);
  const folder = !isSearchMode && isFolder(view) ? view : null;

  const selectedEmail = emails.find((email) => email.id === selectedEmailId);
  if (selectedEmail) return <EmailDetail key={selectedEmail.id} email={selectedEmail} />;

  return (
    <EmailList
      emails={emails}
      selectedId={selectedEmailId}
      folder={folder}
      paging={folder ? { state: pagination[folder], onLoadMore: () => void loadMore(folder) } : undefined}
    />
  );
}
