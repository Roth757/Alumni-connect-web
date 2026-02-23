import { MessagingPage } from '@/components/messaging/MessagingPage';

type MessagingConversationPageProps = {
  params: {
    conversationId: string;
  };
};

export default function MessagingConversationPage({
  params,
}: MessagingConversationPageProps) {
  return <MessagingPage conversationId={params.conversationId} />;
}
