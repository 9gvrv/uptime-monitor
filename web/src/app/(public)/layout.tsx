import { Suspense, type ReactNode } from "react";
import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth/session";
import { PublicFooter } from "@/components/public/footer";
import { PublicNavbar } from "@/components/public/navbar";

async function SessionAwareNavbar() {
  const signedIn = Boolean((await cookies()).get(SESSION_COOKIE)?.value);
  return <PublicNavbar signedIn={signedIn} />;
}

export default function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense fallback={<PublicNavbar signedIn={false} />}>
        <SessionAwareNavbar />
      </Suspense>
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
