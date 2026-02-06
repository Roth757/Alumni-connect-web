export type ChatUserSummary = {
  id: number;
  username: string;
  display_name: string;
  avatar_url: string;
  program: string;
  current_occupation: string;
};

export type ChatMessage = {
  id: number | string;
  conversation_id: string;
  sender_id: number;
  body: string;
  client_msg_id: string | null;
  status: 'sent' | 'delivered' | 'read';
  delivered_at: string | null;
  read_at: string | null;
  deleted_at: string | null;
  created_at: string;
  optimistic?: boolean;
};

export type ConversationSummary = {
  id: string;
  other_user: ChatUserSummary;
  last_message: ChatMessage | null;
  unread_count: number;
  updated_at: string;
  created_at: string;
};

export type ConversationMessagesResponse = {
  results: ChatMessage[];
  next_cursor: string | null;
};

export type MeResponse = {
  user: {
    id: number;
    username: string;
    email: string;
    first_name: string;
    last_name: string;
  };
  profile: ChatUserSummary;
};
