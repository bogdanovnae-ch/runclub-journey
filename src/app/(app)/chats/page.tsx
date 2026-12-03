import Link from "next/link";

import { formatRelative } from "@/lib/format";
import { listChats } from "@/lib/mock/social-repo";
import { currentUser } from "@/lib/session";

const TYPE_LABEL: Record<string, string> = {
  direct: "личный",
  run: "пробежка",
  club: "клуб",
};

export default async function ChatsPage() {
  const user = await currentUser();
  if (!user) return null;

  const chats = listChats(user.id);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold">Чаты</h1>
        <p className="mt-1 text-sm text-neutral-400">
          Договаривайтесь о месте и времени встречи.
        </p>
      </header>

      <div className="space-y-3">
        {chats.length === 0 && (
          <p className="card text-sm text-neutral-400">
            Пока нет диалогов. Напишите бегуну из поиска компании.
          </p>
        )}

        {chats.map((chat) => (
          <Link key={chat.id} href={`/chats/${chat.id}`} className="card block">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-neutral-50">{chat.title}</h2>
                <p className="mt-1 text-sm text-neutral-400">
                  {chat.last_message
                    ? `${chat.last_message.sender.display_name}: ${chat.last_message.text}`
                    : "Сообщений пока нет"}
                </p>
              </div>
              <div className="text-right">
                <span className="badge">{TYPE_LABEL[chat.type] ?? chat.type}</span>
                <p className="mt-2 text-xs text-neutral-500">
                  {formatRelative(
                    chat.last_message?.created_at ?? chat.created_at,
                  )}
                </p>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
