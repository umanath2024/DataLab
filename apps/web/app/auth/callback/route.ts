import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Exchanges the code from confirmation / password-reset emails and from "Continue with Google"
 * for a session. A brand-new Google account gets only the first name Google provides as its
 * display name (students can change it in Account); nothing else from the Google profile is stored.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextParam = url.searchParams.get("next") ?? "/dashboard";
  const next = nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/dashboard";
  const fail = (msg: string) => NextResponse.redirect(new URL("/login?error=" + encodeURIComponent(msg), url.origin));

  if (url.searchParams.get("error")) {
    return fail(url.searchParams.get("error") === "access_denied"
      ? "Google sign-in was cancelled. You can try again or use your email."
      : "Google sign-in did not finish. Please try again.");
  }
  if (!code) return fail("That link is invalid or has expired.");

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error) return fail("That link is invalid or has expired.");

  const u = data.user;
  const isNewGoogle = u?.app_metadata?.provider === "google"
    && !u.user_metadata?.display_name
    && Date.now() - new Date(u.created_at).getTime() < 10 * 60_000;
  if (isNewGoogle) {
    const full = String(u.user_metadata?.full_name ?? u.user_metadata?.name ?? "").trim();
    const first = full.split(/\s+/)[0]?.slice(0, 60);
    if (first) await sb.rpc("update_my_profile", { p_display_name: first }); // best effort
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
