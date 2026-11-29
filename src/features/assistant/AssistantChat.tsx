import { memo } from 'react';
import { isDemoMode } from '@/features/demo/is-demo';
import { DemoAssistant } from './DemoAssistant';
import { LocalAssistant } from './agent/components/LocalAssistant';

export const AssistantChat = memo(function AssistantChat() {
  return isDemoMode() ? <DemoAssistant /> : <LocalAssistant />;
});
