import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { PublicFooter } from "@/components/public/footer";
import { PublicNavbar } from "@/components/public/navbar";

export default async function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  const signedIn = Boolean((await cookies()).get(SESSION_COOKIE)?.value);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar signedIn={signedIn} />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
