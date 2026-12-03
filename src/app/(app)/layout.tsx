import { redirect } from "next/navigation";

import AppNav from "@/components/layout/AppNav";
import { mapMyProfile } from "@/lib/mock/mappers";
import { currentUser } from "@/lib/session";

export default async function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen">
      <AppNav profile={mapMyProfile(user)} />
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">
        {children}
      </main>
    </div>
  );
}
