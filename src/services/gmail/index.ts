/**
 * Gmail Service - Facade for modular Gmail API operations
 *
 * This module provides a backward-compatible facade to the refactored Gmail service.
 * The public API remains the same as the original monolithic GmailService class.
 *
 * @module services/gmail
 */

import { getAuthUrl, exchangeCodeForToken, refreshToken } from './oauth';
import { createApiMethods, ApiMethods, SendEmailOptions } from './api';
import { createFlowMethods, FlowMethods } from './flow';
import { createLabelMethods, LabelMethods } from './labels';
import { parseMessage } from './parsers';
import { EmailError } from './types';

/**
 * Gmail API Service
 *
 * Facade class that delegates to specialized modules while maintaining
 * backward compatibility with existing code.
 */
export class GmailService {
  private accessToken: string | null = null;
  private api: ApiMethods;
  private flow: FlowMethods;
  private labelApi: LabelMethods;

  constructor(accessToken?: string) {
    if (accessToken) {
      this.accessToken = accessToken;
    }
    // Create API methods with a callback to get the current access token
    this.api = createApiMethods(() => this.accessToken);
    this.flow = createFlowMethods(() => this.accessToken);
    this.labelApi = createLabelMethods(() => this.accessToken);
  }

  /**
   * Set the access token
   */
  setAccessToken(token: string): void {
    this.accessToken = token;
  }

  // Static OAuth methods (delegated to oauth module)

  /**
   * Get the OAuth URL for authentication
   */
  static getAuthUrl = getAuthUrl;

  /**
   * Exchange authorization code for access token
   */
  static exchangeCodeForToken = exchangeCodeForToken;

  /**
   * Refresh the access token
   */
  static refreshToken = refreshToken;

  // Instance API methods (delegated to api module)

  /**
   * Get user profile
   */
  getUserProfile() {
    return this.api.getUserProfile();
  }

  /**
   * List messages
   */
  listMessages(labelIds?: string[], maxResults?: number, pageToken?: string) {
    return this.api.listMessages(labelIds, maxResults, pageToken);
  }

  /**
   * Get a single message
   */
  getMessage(id: string) {
    return this.api.getMessage(id);
  }

  /**
   * Get multiple messages in batch
   */
  getBatchMessages(ids: string[]) {
    return this.api.getBatchMessages(ids);
  }

  /**
   * Search messages
   */
  searchMessages(query: string, maxResults?: number, pageToken?: string) {
    return this.api.searchMessages(query, maxResults, pageToken);
  }

  /**
   * Send an email
   */
  sendEmail(options: SendEmailOptions) {
    return this.api.sendEmail(options);
  }

  getAttachment(messageId: string, attachmentId: string) {
    return this.api.getAttachment(messageId, attachmentId);
  }

  /**
   * Save a draft without sending it
   */
  createDraft(options: SendEmailOptions) {
    return this.api.createDraft(options);
  }

  deleteDraft(id: string) {
    return this.api.deleteDraft(id);
  }

  /**
   * Modify labels (mark as read/unread, etc.)
   */
  modifyMessage(id: string, addLabels?: string[], removeLabels?: string[]) {
    return this.api.modifyMessage(id, addLabels, removeLabels);
  }

  /**
   * Mark message as read
   */
  markAsRead(id: string) {
    return this.api.markAsRead(id);
  }

  /**
   * Mark message as unread
   */
  markAsUnread(id: string) {
    return this.api.markAsUnread(id);
  }

  /**
   * Set up watch for push notifications
   */
  watch(topicName: string) {
    return this.api.watch(topicName);
  }

  /**
   * Stop watching for push notifications
   */
  stop() {
    return this.api.stop();
  }

  /**
   * Get a full thread with all messages
   */
  getThread(threadId: string) {
    return this.api.getThread(threadId);
  }

  /**
   * List the mailbox labels
   */
  listLabels() {
    return this.flow.listLabels();
  }

  /**
   * Get the id of a label by name, creating it when missing
   */
  ensureLabel(name: string) {
    return this.flow.ensureLabel(name);
  }

  getLabelCounts(labelId: string, signal?: AbortSignal) {
    return this.flow.getLabelCounts(labelId, signal);
  }

  createLabel(name: string) {
    return this.labelApi.createLabel(name);
  }

  updateLabel(id: string, name: string) {
    return this.labelApi.updateLabel(id, name);
  }

  deleteLabel(id: string) {
    return this.labelApi.deleteLabel(id);
  }

  batchModifyMessages(ids: string[], addLabels: string[], removeLabels: string[]) {
    return this.labelApi.batchModifyMessages(ids, addLabels, removeLabels);
  }

  // Parsing methods (delegated to parsers module)

  /**
   * Parse a Gmail message to our Email format
   */
  parseMessage = parseMessage;
}

/**
 * Create a Gmail service instance
 *
 * Factory function for creating a GmailService with an optional access token.
 *
 * @param accessToken - Optional OAuth access token
 * @returns A new GmailService instance
 */
export function createGmailService(accessToken?: string): GmailService {
  return new GmailService(accessToken);
}

/**
 * Re-export EmailError for convenience
 */
export { EmailError };
