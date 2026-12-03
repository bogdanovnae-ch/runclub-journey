import Link from "next/link";
import { redirect } from "next/navigation";

import AuthForm from "@/components/auth/AuthForm";
import { currentUser } from "@/lib/session";

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect("/feed");

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <Link href="/" className="text-lg font-black tracking-tight text-lime-400">
        RUNCLUB
      </Link>
      <h1 className="mt-6 text-3xl font-bold">Вход в клуб</h1>
      <p className="mt-2 text-sm text-neutral-400">
        Демо-аккаунты: любой email из сидов и пароль <code>runclub</code>.
      </p>

      <div className="card mt-8">
        <AuthForm mode="login" />
      </div>

      <p className="mt-6 text-sm text-neutral-400">
        Нет аккаунта?{" "}
        <Link href="/register" className="text-lime-400 hover:underline">
          Зарегистрироваться
        </Link>
      </p>
    </main>
  );
}
