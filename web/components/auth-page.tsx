import { AuthForm } from "@/components/auth-form";

type Mode = "signup" | "login";

const intro: Record<Mode, { heading: string; lead: string; note: string }> = {
  signup: {
    heading: "Create an account",
    lead: "An account gives you a profile to return to. Saved monitors, incident history and email verification are coming next.",
    note: "The free URL check on the home page never needs an account.",
  },
  login: {
    heading: "Sign in to your account",
    lead: "Use the email and password you signed up with. The session token is kept in this browser.",
    note: "Saved monitors and verification screens are not part of this release yet.",
  },
};

export function AuthPage({ mode }: { mode: Mode }) {
  const content = intro[mode];

  return (
    <main id="main">
      <div className="wrap auth-shell">
        <div className="auth-intro">
          <h1>{content.heading}</h1>
          <p>{content.lead}</p>
          <p className="auth-note">{content.note}</p>
        </div>
        <AuthForm mode={mode} />
      </div>
    </main>
  );
}
