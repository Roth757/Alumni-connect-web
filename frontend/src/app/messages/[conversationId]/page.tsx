import { redirect } from 'next/navigation';

type LegacyConversationPageProps = {
  params: {
    conversationId: string;
  };
};

export default function LegacyConversationPage({
  params,
}: LegacyConversationPageProps) {
  redirect(`/messaging/${params.conversationId}`);
}
