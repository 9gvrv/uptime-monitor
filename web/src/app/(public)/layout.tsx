import { Suspense, type ReactNode } from "react";
import { PublicFooter } from "@/components/public/footer";
import { PublicNavbar } from "@/components/public/navbar";
import { getServerSessionUser } from "@/lib/auth/server-session";

async function SessionAwareNavbar() {
  const user = await getServerSessionUser().catch(() => null);
  return (
    <PublicNavbar
      emailVerified={Boolean(user?.emailVerified)}
      signedIn={Boolean(user)}
    />
  );
}

export default function PublicLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Suspense
        fallback={<PublicNavbar emailVerified={false} signedIn={false} />}
      >
        <SessionAwareNavbar />
      </Suspense>
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
