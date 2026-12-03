"use client";

import { useEffect, useRef, useState } from "react";

import { api, errorMessage } from "@/lib/api-client";
import { CHAT_POLL_INTERVAL_MS } from "@/lib/config";
import { formatTime } from "@/lib/format";
import type { Message } from "@/types/api";

interface ChatViewProps {
  chatId: string;
  initialMessages: Message[];
  myId: string;
}

export default function ChatView({
  chatId,
  initialMessages,
  myId,
}: ChatViewProps) {
  const [messages, setMessages] = useState(initialMessages);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // Веб-MVP использует опрос вместо WebSocket (docs/CONTEXT.md).
  useEffect(() => {
    const timer = setInterval(() => {
      const lastId = messages[messages.length - 1]?.id;
      const query = lastId ? `?after_id=${lastId}` : "";
      api
        .get<{ items: Message[] }>(`/chats/${chatId}/messages${query}`)
        .then((response) => {
          if (response.items.length > 0) {
            setMessages((previous) => [...previous, ...response.items]);
          }
        })
        .catch(() => undefined);
    }, CHAT_POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [chatId, messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const send = async () => {
    const value = text.trim();
    if (!value) return;

    setPending(true);
    setError(null);
    try {
      const message = await api.post<Message>(`/chats/${chatId}/messages`, {
        text: value,
      });
      setMessages((previous) => [...previous, message]);
      setText("");
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="card flex h-[32rem] flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto pr-1">
        {messages.length === 0 && (
          <p className="text-sm text-neutral-400">
            Сообщений пока нет. Предложите время и место встречи.
          </p>
        )}

        {messages.map((message) => {
          const mine = message.sender.id === myId;
          return (
            <div
              key={message.id}
              className={mine ? "flex justify-end" : "flex justify-start"}
            >
              <div
                className={
                  mine
                    ? "max-w-[80%] rounded-2xl rounded-br-sm bg-lime-400/20 px-4 py-2"
                    : "max-w-[80%] rounded-2xl rounded-bl-sm bg-white/5 px-4 py-2"
                }
              >
                {!mine && (
                  <p className="text-xs font-semibold text-lime-300">
                    {message.sender.display_name}
                  </p>
                )}
                <p className="text-sm text-neutral-100">{message.text}</p>
                <p className="mt-1 text-[11px] text-neutral-500">
                  {formatTime(message.created_at)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && <p className="mt-2 text-xs text-red-300">{error}</p>}

      <form
        className="mt-3 flex gap-2 border-t border-white/10 pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <input
          className="input"
          value={text}
          placeholder="Встречаемся у моста в 19:00?"
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="btn-primary" disabled={pending}>
          Отправить
        </button>
      </form>
    </div>
  );
}
