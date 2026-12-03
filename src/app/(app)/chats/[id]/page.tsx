import Link from "next/link";
import { notFound } from "next/navigation";

import ChatView from "@/components/chat/ChatView";
import { getChat, listMessages } from "@/lib/mock/social-repo";
import { currentUser } from "@/lib/session";

export default async function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await currentUser();
  if (!user) return null;

  const { id } = await params;
  const chat = getChat(id, user.id);
  const messages = listMessages(id, user.id);
  if (!chat || !messages) notFound();

  return (
    <div className="space-y-4">
      <Link href="/chats" className="text-sm text-lime-400 hover:underline">
        ← Все чаты
      </Link>

      <header>
        <h1 className="text-2xl font-bold">{chat.title}</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {chat.members.map((member) => member.display_name).join(", ")}
        </p>
      </header>

      <ChatView
        chatId={chat.id}
        initialMessages={messages}
        myId={user.id}
      />
    </div>
  );
}
