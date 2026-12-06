import { AppState, Platform } from "react-native";
import Constants from "expo-constants";
import { createClient } from "@supabase/supabase-js";
import { createApi } from "@satdl/api-client";
import { secureChunkedStorage } from "./secureStorage";

const extra = (Constants.expoConfig?.extra ?? {}) as { supabaseUrl?: string; supabaseAnonKey?: string; webUrl?: string };
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? extra.supabaseUrl ?? "";
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? extra.supabaseAnonKey ?? "";
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL ?? extra.webUrl ?? "";

/** Same Supabase project, auth and RPCs as the web app — progress syncs automatically. */
export const supabase = createClient(url, anon, {
  auth: { storage: secureChunkedStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
});

export const api = createApi(supabase, Platform.OS === "ios" ? "ios" : "android");

// Refresh tokens only while the app is in the foreground.
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
