import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const STUDENT_PREFIXES = ["/dashboard", "/learn", "/adaptive", "/diagnostic", "/q/", "/review", "/review-queue", "/settings"];
const STAFF_PREFIX = "/admin";

/**
 * Refreshes the Supabase session cookie on every request and gates protected
 * routes. Staff routes are verified AGAIN in app/admin/layout.tsx (server) and
 * by every admin RPC (database), so this is only the first of three checks.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const path = request.nextUrl.pathname;
  const needsAuth = path.startsWith(STAFF_PREFIX) || STUDENT_PREFIXES.some((p) => path.startsWith(p));

  if (needsAuth && !data.user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  if ((path === "/login" || path === "/signup") && data.user) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|svg|webp|ico)$).*)"],
};
