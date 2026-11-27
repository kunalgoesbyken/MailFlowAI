import { toast } from 'sonner';
import { useCallback } from 'react';
import { useAppStore } from '@/store';
import { createGmailService } from '@/services/gmail';
import { getValidAccessToken } from '@/services/auth';
import { createEmailFetchError, createEmailSendError, createGmailApiError, logError } from '@/lib/errors';
import type { Email } from '@/types/email';
import type { GmailMessage } from '@/types/email';

const PAGE_SIZE = 30;

export function useEmails() {
  const {
    emails,
    setEmails,
    isLoading,
    setIsLoading,
    setIsSending,
    setLastSyncTime,
    pagination,
    setPagination,
    resetAllPagination,
  } = useAppStore();

  /**
   * Fetch inbox emails with pagination support
   */
  const fetchInbox = useCallback(async () => {
    // Prevent duplicate requests
    if (pagination.inbox.status === 'loading') {
      return;
    }

    try {
      setIsLoading(true);
      setPagination('inbox', { status: 'loading' });

      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      // Get current page token from pagination state
      const currentPageToken = pagination.inbox.pageToken;

      // List messages
      const response = await gmail.listMessages(['INBOX'], PAGE_SIZE, currentPageToken || undefined);

      // Guard for empty/undefined messages
      if (!response.messages || response.messages.length === 0) {
        setEmails('inbox', []);
        setPagination('inbox', {
          nextPageToken: null,
          hasMore: false,
          pageToken: null,
          status: 'success',
          lastLoadedAt: Date.now(),
        });
        setLastSyncTime(new Date());
        setIsLoading(false);
        return;
      }

      // Fetch full message details
      const fullMessages = await gmail.getBatchMessages(
        response.messages.map((m) => m.id)
      );

      // Parse messages
      const parsedEmails = fullMessages.map((msg: GmailMessage) =>
        gmail.parseMessage(msg)
      );

      // Append or replace emails based on whether we're paginating
      if (currentPageToken) {
        // Appending - add to existing emails
        setEmails('inbox', [...emails.inbox, ...parsedEmails]);
      } else {
        // Initial fetch - replace emails
        setEmails('inbox', parsedEmails);
      }

      // Update pagination state with next page token and timestamp
      setPagination('inbox', {
        nextPageToken: response.nextPageToken || null,
        hasMore: !!response.nextPageToken,
        pageToken: response.nextPageToken || null,
        status: 'success',
        lastLoadedAt: Date.now(),
      });

      setLastSyncTime(new Date());
    } catch (error) {
      const appError = createEmailFetchError({
        userMessage: 'Failed to fetch inbox emails.',
        technicalMessage: error instanceof Error ? error.message : 'Failed to fetch inbox emails',
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
      setPagination('inbox', { status: 'error' });
    } finally {
      setIsLoading(false);
    }
  }, [emails.inbox, pagination.inbox.pageToken, setEmails, setIsLoading, setLastSyncTime, setPagination]);

  /**
   * Fetch sent emails with pagination support
   */
  const fetchSent = useCallback(async () => {
    // Prevent duplicate requests
    if (pagination.sent.status === 'loading') {
      return;
    }

    try {
      setIsLoading(true);
      setPagination('sent', { status: 'loading' });

      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      // Get current page token from pagination state
      const currentPageToken = pagination.sent.pageToken;

      // List messages
      const response = await gmail.listMessages(['SENT'], PAGE_SIZE, currentPageToken || undefined);

      // Guard for empty/undefined messages
      if (!response.messages || response.messages.length === 0) {
        setEmails('sent', []);
        setPagination('sent', {
          nextPageToken: null,
          hasMore: false,
          pageToken: null,
          status: 'success',
          lastLoadedAt: Date.now(),
        });
        setLastSyncTime(new Date());
        setIsLoading(false);
        return;
      }

      // Fetch full message details
      const fullMessages = await gmail.getBatchMessages(
        response.messages.map((m) => m.id)
      );

      // Parse messages
      const parsedEmails = fullMessages.map((msg: GmailMessage) =>
        gmail.parseMessage(msg)
      );

      // Append or replace emails based on whether we're paginating
      if (currentPageToken) {
        // Appending - add to existing emails
        setEmails('sent', [...emails.sent, ...parsedEmails]);
      } else {
        // Initial fetch - replace emails
        setEmails('sent', parsedEmails);
      }

      // Update pagination state with next page token and timestamp
      setPagination('sent', {
        nextPageToken: response.nextPageToken || null,
        hasMore: !!response.nextPageToken,
        pageToken: response.nextPageToken || null,
        status: 'success',
        lastLoadedAt: Date.now(),
      });

      setLastSyncTime(new Date());
    } catch (error) {
      const appError = createEmailFetchError({
        userMessage: 'Failed to fetch sent emails.',
        technicalMessage: error instanceof Error ? error.message : 'Failed to fetch sent emails',
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
      setPagination('sent', { status: 'error' });
    } finally {
      setIsLoading(false);
    }
  }, [emails.sent, pagination.sent.pageToken, setEmails, setIsLoading, setLastSyncTime, setPagination]);

  /**
   * Load more emails for a specific folder
   */
  const loadMore = useCallback(async (type: 'inbox' | 'sent') => {
    const paginationState = pagination[type];

    // Don't load if already loading or no more emails
    if (paginationState.status === 'loading' || !paginationState.hasMore || !paginationState.nextPageToken) {
      return;
    }

    try {
      // Set loading state for pagination
      setPagination(type, { status: 'loading' });

      // Update page token to fetch next page
      setPagination(type, { pageToken: paginationState.nextPageToken });

      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      const labelIds = type === 'inbox' ? ['INBOX'] : ['SENT'];
      const response = await gmail.listMessages(labelIds, PAGE_SIZE, paginationState.nextPageToken);

      // Guard for empty/undefined messages
      if (!response.messages || response.messages.length === 0) {
        setPagination(type, {
          nextPageToken: null,
          hasMore: false,
          pageToken: paginationState.nextPageToken,
          status: 'success',
          lastLoadedAt: Date.now(),
        });
        setLastSyncTime(new Date());
        return;
      }

      // Fetch full message details
      const fullMessages = await gmail.getBatchMessages(
        response.messages.map((m) => m.id)
      );

      // Parse messages
      const parsedEmails = fullMessages.map((msg: GmailMessage) =>
        gmail.parseMessage(msg)
      );

      // Append to existing emails
      setEmails(type, [...emails[type], ...parsedEmails]);

      // Update pagination state
      setPagination(type, {
        nextPageToken: response.nextPageToken || null,
        hasMore: !!response.nextPageToken,
        pageToken: response.nextPageToken || null,
        status: 'success',
        lastLoadedAt: Date.now(),
      });

      setLastSyncTime(new Date());
    } catch (error) {
      const appError = createEmailFetchError({
        userMessage: `Failed to load more ${type} emails.`,
        technicalMessage: error instanceof Error ? error.message : `Failed to load more ${type} emails`,
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
      setPagination(type, { status: 'error' });
    }
  }, [pagination, emails, setEmails, setLastSyncTime, setPagination]);

  /**
   * Send an email
   */
  const sendEmail = useCallback(
    async (options: {
      to: string[];
      subject: string;
      body: string;
      cc?: string[];
      bcc?: string[];
    }) => {
      try {
        // Set sending state
        setIsSending(true);

        const token = await getValidAccessToken();
        const gmail = createGmailService(token);

        const result = await gmail.sendEmail(options);

        // Refresh sent folder
        await fetchSent();

        return result;
      } catch (error) {
        const appError = createEmailSendError({
          userMessage: 'Failed to send email.',
          technicalMessage: error instanceof Error ? error.message : 'Failed to send email',
          originalError: error instanceof Error ? error : undefined,
        });
        logError(appError);
      } finally {
        setIsSending(false);
      }
    },
    [fetchSent, setIsSending]
  );

  /**
   * Reply to an email
   */
  const replyToEmail = useCallback(
    async (emailId: string, body: string) => {
      try {
        const token = await getValidAccessToken();
        const gmail = createGmailService(token);

        // Find the email in our store
        const email = [...emails.inbox, ...emails.sent].find(
          (e) => e.id === emailId
        );

        if (!email) {
          throw new Error('Email not found');
        }

        // Reply to sender
        const to = [email.from.email];

        const result = await gmail.sendEmail({
          to,
          subject: email.subject.startsWith('Re:')
            ? email.subject
            : `Re: ${email.subject}`,
          body,
          threadId: email.threadId,
          inReplyTo: email.messageId,
          references: email.references,
        });

        // Refresh
        await fetchSent();

        return result;
      } catch (error) {
        const appError = createEmailSendError({
          userMessage: 'Failed to reply to email.',
          technicalMessage: error instanceof Error ? error.message : 'Failed to reply to email',
          originalError: error instanceof Error ? error : undefined,
        });
        logError(appError);
        return null;
      }
    },
    [emails, fetchSent]
  );

  /**
   * Mark as read/unread
   */
  const markAsRead = useCallback(async (emailId: string, isRead = true) => {
    try {
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      if (isRead) {
        await gmail.markAsRead(emailId);
      } else {
        await gmail.markAsUnread(emailId);
      }

      // Update local state
      useAppStore.getState().updateEmail(emailId, { isUnread: !isRead });
    } catch (error) {
      const appError = createGmailApiError({
        userMessage: 'Failed to update email status.',
        technicalMessage: error instanceof Error ? error.message : 'Failed to update email status',
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
    }
  }, []);

  /**
   * Search emails with caching (60-second cache)
   */
  const searchEmails = useCallback(async (query: string): Promise<Email[]> => {
    const state = useAppStore.getState();
    const SEARCH_CACHE_DURATION = 60000; // 60 seconds

    // Check if we have cached results for this query
    if (
      state.search.isSearchMode &&
      state.search.query === query &&
      state.search.timestamp &&
      Date.now() - state.search.timestamp < SEARCH_CACHE_DURATION
    ) {
      return state.search.results;
    }

    try {
      setIsLoading(true);
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      const { messages } = await gmail.searchMessages(query, 50);

      // Guard for empty/undefined messages
      if (!messages || messages.length === 0) {
        const results: Email[] = [];
        state.setSearchResults(results, query);
        return results;
      }

      // Fetch full message details
      const fullMessages = await gmail.getBatchMessages(
        messages.map((m) => m.id)
      );

      // Parse messages
      const results = fullMessages.map((msg: GmailMessage) =>
        gmail.parseMessage(msg)
      );

      // Store results in cache and enter search mode
      state.setSearchResults(results, query);

      return results;
    } catch (error) {
      const appError = createEmailFetchError({
        userMessage: 'Failed to search emails.',
        technicalMessage: error instanceof Error ? error.message : 'Failed to search emails',
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [setIsLoading]);

  /**
   * Fetch a single email
   */
  const fetchEmail = useCallback(async (emailId: string): Promise<Email | null> => {
    try {
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      const message = await gmail.getMessage(emailId);
      return gmail.parseMessage(message);
    } catch (error) {
      const appError = createEmailFetchError({
        userMessage: 'Failed to fetch email.',
        technicalMessage: error instanceof Error ? error.message : 'Failed to fetch email',
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
      return null;
    }
  }, []);

  /**
   * Fetch a full thread
   */
  const fetchThread = useCallback(async (threadId: string): Promise<Email[]> => {
    try {
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);

      const thread = await gmail.getThread(threadId);

      // Update active thread in store
      useAppStore.getState().setActiveThread(thread);

      return thread;
    } catch (error) {
      const appError = createEmailFetchError({
        userMessage: 'Failed to fetch thread.',
        technicalMessage: error instanceof Error ? error.message : 'Failed to fetch thread',
        originalError: error instanceof Error ? error : undefined,
      });
      logError(appError);
      return [];
    }
  }, []);

  const starEmail = useCallback(async (emailId: string) => {
    try {
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);
      const state = useAppStore.getState();
      const email = [...state.emails.inbox, ...state.emails.sent].find((e) => e.id === emailId);
      const isStarred = email?.labels?.includes('STARRED');
      if (isStarred) {
        await gmail.modifyMessage(emailId, [], ['STARRED']);
        state.updateEmail(emailId, { labels: (email?.labels || []).filter((l) => l !== 'STARRED') });
        toast.success('Star removed');
      } else {
        await gmail.modifyMessage(emailId, ['STARRED'], []);
        state.updateEmail(emailId, { labels: [...(email?.labels || []), 'STARRED'] });
        toast.success('Starred');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update star');
    }
  }, []);

  const archiveEmail = useCallback(async (emailId: string) => {
    try {
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);
      await gmail.modifyMessage(emailId, [], ['INBOX']);
      useAppStore.getState().updateEmail(emailId, { labels: [] });
      toast.success('Archived');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to archive email');
    }
  }, []);

  const deleteEmail = useCallback(async (emailId: string) => {
    try {
      const token = await getValidAccessToken();
      const gmail = createGmailService(token);
      await gmail.modifyMessage(emailId, ['TRASH'], []);
      useAppStore.getState().setSelectedEmailId(null);
      toast.success('Moved to trash');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete email');
    }
  }, []);

  return {
    emails,
    isLoading,
    pagination,
    fetchInbox,
    fetchSent,
    loadMore,
    resetAllPagination,
    sendEmail,
    replyToEmail,
    markAsRead,
    starEmail,
    archiveEmail,
    deleteEmail,
    searchEmails,
    fetchEmail,
    fetchThread,
  };
}
