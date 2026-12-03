import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "RUNCLUB — цифровой беговой клуб",
  description:
    "RUNCLUB объединяет бегунов в локальные сообщества: поиск компании рядом, совместные пробежки на Яндекс.Картах, режим «Живой караван» и клубные цели.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body className="font-sans text-neutral-100 antialiased">{children}</body>
    </html>
  );
}
