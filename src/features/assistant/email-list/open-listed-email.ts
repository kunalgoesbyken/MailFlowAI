import { toastError } from '@/lib/error-message';
import { useAppStore } from '@/store';
import { findEmail } from '@/features/flow/selection';
import { getMailProvider } from '@/features/flow/mail-service';
import { openEmail } from '@/features/flow/open-email';
import { selectEmail } from '@/features/mail/select';

const OPEN_FAILED = 'Could not open that email';

export const openListedEmail = async (emailId: string): Promise<void> => {
  const loaded = findEmail(emailId);
  if (loaded) {
    openEmail(loaded);
    return;
  }
  try {
    const email = await (await getMailProvider()).reader.get(emailId);
    useAppStore.getState().setSearchResults([email], email.subject);
    await selectEmail(email);
  } catch (error) {
    toastError(error, OPEN_FAILED);
  }
};
