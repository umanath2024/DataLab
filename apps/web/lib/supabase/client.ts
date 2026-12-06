"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createApi, type Api } from "@satdl/api-client";

let client: SupabaseClient | null = null;
let api: Api | null = null;

export function supabaseBrowser(): SupabaseClient {
  if (!client) {
    client = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  }
  return client;
}

export function browserApi(): Api {
  if (!api) api = createApi(supabaseBrowser(), "web");
  return api;
}
