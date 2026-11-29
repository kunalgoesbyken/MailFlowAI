import type { EmailAddress } from '@/types/email';

type ThreadParticipantsRowProps = {
  messages: { from: EmailAddress; to?: EmailAddress[] }[];
};

const NAME_SEPARATOR = ', ';

const uniqueParticipants = (messages: ThreadParticipantsRowProps['messages']): string[] => {
  const participants = new Map<string, string>();
  for (const message of messages) {
    for (const person of [message.from, ...(message.to ?? [])]) {
      const key = person.email.toLowerCase();
      if (!participants.has(key)) participants.set(key, person.name || person.email);
    }
  }
  return [...participants.values()];
};

export function ThreadParticipantsRow({ messages }: ThreadParticipantsRowProps) {
  const names = uniqueParticipants(messages);
  return (
    <p className="truncate text-xs text-neutral-500">
      {names.length.toLocaleString()} participants: <bdi>{names.join(NAME_SEPARATOR)}</bdi>
    </p>
  );
}
