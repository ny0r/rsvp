import Link from "next/link";
import type { Metadata } from "next";
import { requestAdminSignIn } from "@/app/admin/login/actions";

type Props = { searchParams: Promise<{ sent?: string; error?: string }> };

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: Props) {
  const params = await searchParams;
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="auth-back" href="/">← Back to invitation</Link>
        <span className="auth-mark">b.</span>
        <p className="eyebrow">HOST ACCESS</p>
        <h1>Welcome back.</h1>
        <p className="auth-description">Sign in with an authorized host email to manage birthday responses.</p>
        {params.sent && <p className="form-message success-message" role="status">If this address is an authorized host account, a sign-in link has been sent. Check your inbox.</p>}
        {params.error === "unauthorized" && <p className="form-message error-message" role="alert">This account does not have host access.</p>}
        {params.error && params.error !== "unauthorized" && <p className="form-message error-message" role="alert">We couldn’t send a sign-in link. Check the address and try again.</p>}
        <form action={requestAdminSignIn} className="admin-login-form">
          <label htmlFor="admin-email">Host email</label>
          <input id="admin-email" name="email" type="email" autoComplete="email" maxLength={254} required placeholder="host@example.com" />
          <button className="submit-button" type="submit">Send sign-in link <span aria-hidden="true">↗</span></button>
        </form>
        <p className="auth-footnote">Your address must be on the host list and belong to a confirmed Supabase Auth user. An existing host can manage the list from the dashboard.</p>
      </section>
    </main>
  );
}
