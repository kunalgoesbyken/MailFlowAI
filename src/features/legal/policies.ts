import { REPO_URL, repoFile } from '@/lib/links';
import type { LegalDocument } from './types';

const UPDATED = '30 November 2026';
const GOOGLE_USER_DATA_POLICY = 'https://developers.google.com/terms/api-services-user-data-policy';
const GOOGLE_PERMISSIONS = 'https://myaccount.google.com/permissions';
const ISSUES_URL = `${REPO_URL}/issues`;

export const privacy: LegalDocument = {
  title: 'Privacy policy',
  description: 'What MailFlowAI does with your Gmail data. For signed-in accounts our server never receives your mail or your Google tokens.',
  updated: UPDATED,
  intro:
    'MailFlowAI is a free, open-source Gmail client. It has no database and no analytics. This policy says what it can see, where your data goes and what you can do about it. It describes what the code does, and you can read the code at ' +
    REPO_URL +
    '.',
  sections: [
    {
      id: 'summary',
      title: 'The short version',
      items: [
        'When you sign in with Google, your browser talks to Google directly. The MailFlowAI server never receives your mail, your mail details or your Google tokens.',
        'Your mail stays in Gmail. The only copies are in your own browser, for offline reading and for the features you use.',
        'AI features that read your mail run on your device. The AI service we use online, Groq, only receives text you type yourself, and the sample mail of the demo mailbox, which is not real mail.',
        'We do not sell your data, show ads or use your mail to train a model.',
      ],
    },
    {
      id: 'google-data',
      title: 'Google data we access',
      paragraphs: [
        'MailFlowAI asks for one Gmail permission, gmail.modify. It lets the app read your messages and labels, label and archive them, move them to the trash, create drafts and send mail you write. It does not let the app delete mail permanently.',
        'The app uses that access only to show and manage your mailbox: listing and searching mail, reading threads, applying labels, snoozing, your own automation rules, cleanup tools, reply tracking, sending, and the AI features you start.',
      ],
    },
    {
      id: 'server',
      title: 'What the MailFlowAI server sees',
      paragraphs: [
        'For a signed-in Google account the server sees nothing from Gmail. Sign in uses the Google Identity Services token flow in your browser, so the access token goes from Google to your browser and stays there. The server has no client secret and never receives a token. Every request to the Gmail API is made by your browser straight to Google.',
        'The server answers a few requests that carry no Gmail data: the page files, a setup check that returns whether two settings exist, and AI requests that carry only text you typed, or the sample mail of the demo mailbox. It counts those AI requests by your network address, in memory, for a day, to apply a daily limit. Nothing is written to disk.',
        'Your hosting platform may keep its own request logs, such as your network address and the paths you open. That is outside this app.',
      ],
    },
    {
      id: 'browser',
      title: 'What stays in your browser',
      items: [
        'Your Google access token, in session storage. It is cleared when the tab or browser session ends, and it is never sent to our server.',
        'An offline copy of up to 100 recent inbox messages, message details used for Insights, and your rules, snoozes, reminders, snippets, writing style and settings.',
        'A small hidden backup of those settings, stored as one message in your own Gmail, so clearing browser data does not lose them.',
      ],
    },
    {
      id: 'ai',
      title: 'AI features',
      paragraphs: [
        'AI features that read your mail, such as sorting, summaries, smart replies, drafting and the assistant, run on your device, using the AI model built into Chrome. They do not send your mail anywhere.',
        'Two features can send only text you typed to Groq through our server, when on-device AI is not ready: describing an automation rule, and describing a mail search. A search also sends today’s date and which search options are available. Groq does not receive your mail, sender names, subjects or label names for a signed-in account. Outside the demo mailbox, our server refuses AI requests that carry anything else.',
        'The demo mailbox is a fake mailbox in your browser. It is not Google data. If you use AI in the demo, the sample mail and your messages go to Groq.',
        'Groq does not retain inference data by default and may keep logs for up to 30 days while it investigates errors or abuse. See Groq’s own policy for details.',
      ],
    },
    {
      id: 'limited-use',
      title: 'Google API Services User Data Policy',
      paragraphs: [
        `MailFlowAI’s use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy (${GOOGLE_USER_DATA_POLICY}), including the Limited Use requirements.`,
        'Gmail data is used only to provide the user-facing features described above. It is not transferred to anyone except to run those features on your behalf, it is not used for advertising, it is not sold, and people do not read it.',
      ],
    },
    {
      id: 'control',
      title: 'Your choices',
      items: [
        'Sign out in the app to clear your tokens and the data this browser saved for that account.',
        `Revoke MailFlowAI’s access at any time at ${GOOGLE_PERMISSIONS}.`,
        'Clear site data in your browser to remove everything stored locally. Your rules and snoozes come back from your Gmail backup the next time you sign in.',
        'Delete the MailFlow labels in Gmail to remove what the app added there.',
        'There is nothing to delete on our server because it stores nothing about you.',
      ],
    },
    {
      id: 'changes',
      title: 'Changes and contact',
      paragraphs: [
        'If this policy changes, the new version is published on this page with a new date. If you run your own copy, you are the operator of that copy and these facts apply to your deployment.',
        `Questions or requests: open an issue at ${ISSUES_URL}. The detailed technical notes are in ${repoFile('docs/privacy.md')}.`,
      ],
    },
  ],
};

export const terms: LegalDocument = {
  title: 'Terms of service',
  description: 'The terms for using MailFlowAI, a free open-source Gmail client.',
  updated: UPDATED,
  intro: 'These terms cover your use of MailFlowAI, a free, open-source Gmail client. By signing in or opening the demo you agree to them.',
  sections: [
    {
      id: 'service',
      title: 'The service',
      paragraphs: [
        'MailFlowAI lets you read and manage your own Gmail mailbox in the browser, with rules, cleanup tools and AI features. It is free. The source code is released under the MIT license.',
        'Use it only with Google accounts you are allowed to use, and follow Google’s own terms when you do.',
      ],
    },
    {
      id: 'use',
      title: 'Acceptable use',
      items: [
        'Do not use MailFlowAI to send spam, to break the law or to harm others.',
        'Do not try to overload, probe or bypass the limits of the service, such as the daily AI credits.',
        'Do not use the demo mailbox or the AI features to build a competing service from their output at scale.',
      ],
    },
    {
      id: 'ai',
      title: 'AI output',
      paragraphs: ['AI features can be wrong. Check drafts, rules and searches before you rely on them. You are responsible for what you send and for the rules you turn on.'],
    },
    {
      id: 'warranty',
      title: 'No warranty',
      paragraphs: [
        'MailFlowAI is provided as is, without warranty of any kind. To the extent the law allows, the author is not liable for lost mail, missed messages or any other damage that comes from using it. Keep your important mail safe in Gmail, which is where it stays.',
      ],
    },
    {
      id: 'privacy',
      title: 'Privacy',
      paragraphs: ['The privacy policy on this site explains what the app does with your data. For signed-in accounts the MailFlowAI server never receives your mail or your Google tokens.'],
    },
    {
      id: 'changes',
      title: 'Changes and contact',
      paragraphs: [`These terms can change. The current version is always on this page. Questions: open an issue at ${ISSUES_URL}.`],
    },
  ],
};
