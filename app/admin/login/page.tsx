import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { adminPasswordSignIn } from "@/app/admin/login/actions";
import { isAuthorizedAdmin } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";
import { getCelebrantName } from "@/lib/share-preview";
import { GemLogo } from "@/components/gem-logo";

type Props = { searchParams: Promise<{ error?: string }> };

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLoginPage({ searchParams }: Props) {
  const supabase = await createClient();

  // Returning hosts should go directly to their dashboard instead of seeing
  // the sign-in form and assuming that visiting the invitation signed them out.
  if (await isAuthorizedAdmin(supabase)) redirect("/admin");

  const params = await searchParams;
  const name = await getCelebrantName();
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="auth-back" href="/">Back to invitation</Link>
        <GemLogo className="auth-gem" />
        <p className="auth-brand">{name}’s Birthday</p>
        <p className="eyebrow">HOST ACCESS</p>
        <h1>Welcome back.</h1>
        <p className="auth-description">Sign in with your host email and password to manage birthday responses.</p>
        {params.error === "credentials" && <p className="form-message error-message" role="alert">The email or password is incorrect. Please try again.</p>}
        {params.error === "unauthorized" && <p className="form-message error-message" role="alert">This account does not have host access. Ask an existing host to add your email address.</p>}
        {params.error === "invalid" && <p className="form-message error-message" role="alert">Enter a valid email address and password.</p>}
        {params.error === "signin" && <p className="form-message error-message" role="alert">We couldn’t sign you in right now. Please try again.</p>}
        <form action={adminPasswordSignIn} className="admin-login-form">
          <label htmlFor="admin-email">Host email</label>
          <input id="admin-email" name="email" type="email" autoComplete="username" maxLength={254} required placeholder="host@example.com" />
          <label htmlFor="admin-password">Password</label>
          <input id="admin-password" name="password" type="password" autoComplete="current-password" maxLength={1024} required placeholder="Enter your password" />
          <button className="submit-button" type="submit">Sign in</button>
        </form>
        <p className="auth-footnote">Only confirmed Supabase accounts whose email addresses are on the host list can sign in. Public registration is disabled. Passwords are managed securely through Supabase Auth.</p>
      </section>
    </main>
  );
}
