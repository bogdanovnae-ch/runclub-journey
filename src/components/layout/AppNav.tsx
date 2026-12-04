"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { api } from "@/lib/api-client";
import type { MyProfile } from "@/types/api";

const LINKS = [
  { href: "/feed", label: "Лента" },
  { href: "/search", label: "Поиск компании" },
  { href: "/routes/new", label: "Создать маршрут" },
  { href: "/live", label: "Живой караван" },
  { href: "/clubs", label: "Клубы" },
  { href: "/chats", label: "Чаты" },
  { href: "/journey", label: "Путешествие" },
];

export default function AppNav({ profile }: { profile: MyProfile }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  const logout = async () => {
    setPending(true);
    try {
      await api.post("/auth/logout");
      router.replace("/login");
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-ink-950/80 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link
          href="/feed"
          className="text-base font-black tracking-tight text-lime-400"
        >
          RUNCLUB
        </Link>

        <nav className="order-3 flex w-full flex-wrap gap-1 sm:order-2 sm:w-auto">
          {LINKS.map((link) => {
            const active =
              pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={active ? "nav-link-active" : "nav-link"}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="order-2 ml-auto flex items-center gap-2 sm:order-3">
          <Link href="/profile" className="nav-link">
            {profile.display_name}
          </Link>
          <button
            type="button"
            className="btn-ghost px-3 py-1.5 text-xs"
            onClick={() => void logout()}
            disabled={pending}
          >
            Выйти
          </button>
        </div>
      </div>
    </header>
  );
}
