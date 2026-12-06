import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from "react-native";
import { Link } from "expo-router";
import { signInSchema, signUpSchema } from "@satdl/validation";
import { TAGLINE } from "@satdl/shared";
import { supabase, WEB_URL } from "@/lib/supabase";
import { useTheme } from "@/lib/theme";
import { Button, ErrorBox, LogoMark, T } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "signup" | "forgot" }) {
  const { c } = useTheme();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === "login") {
        const v = signInSchema.safeParse({ email, password });
        if (!v.success) throw new Error(v.error.issues[0]!.message);
        const { error } = await supabase.auth.signInWithPassword(v.data);
        if (error) throw new Error(error.message === "Invalid login credentials" ? "Email or password is incorrect." : error.message);
      } else if (mode === "signup") {
        const v = signUpSchema.safeParse({ email, password, displayName: name });
        if (!v.success) throw new Error(v.error.issues[0]!.message);
        const { data, error } = await supabase.auth.signUp({
          email: v.data.email, password: v.data.password,
          options: { data: { display_name: v.data.displayName }, emailRedirectTo: WEB_URL ? `${WEB_URL}/auth/callback?next=/dashboard` : undefined },
        });
        if (error) throw error;
        if (!data.session) setNotice(`We sent a confirmation link to ${v.data.email}. Open it, then log in here.`);
      } else {
        if (!/\S+@\S+\.\S+/.test(email)) throw new Error("Enter a valid email address.");
        await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: WEB_URL ? `${WEB_URL}/auth/callback?next=/reset-password` : undefined });
        setNotice("If an account exists for that address, a reset link is on its way. Open it to choose a new password, then log in here.");
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const input = { borderWidth: 1, borderColor: c.border, borderRadius: 12, minHeight: 50, paddingHorizontal: 14, fontSize: 16, color: c.text, backgroundColor: c.surface } as const;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 24, gap: 14 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: "center", gap: 10, marginBottom: 8 }}>
          <LogoMark size={64} />
          <Text style={{ fontSize: 26, fontWeight: "800", color: c.text }}>SAT <Text style={{ color: c.primary }}>DataLab</Text></Text>
          <T muted size={14} style={{ textAlign: "center" }}>{TAGLINE}</T>
        </View>
        <T bold size={20}>{mode === "login" ? "Log in" : mode === "signup" ? "Create your account" : "Reset your password"}</T>
        {mode === "signup" ? <TextInput style={input} placeholder="First name or nickname" placeholderTextColor={c.textMuted} value={name} onChangeText={setName} autoComplete="nickname" maxLength={60} accessibilityLabel="First name or nickname" /> : null}
        <TextInput style={input} placeholder="Email" placeholderTextColor={c.textMuted} value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" accessibilityLabel="Email" />
        {mode !== "forgot" ? <TextInput style={input} placeholder={mode === "signup" ? "Password (8+ characters)" : "Password"} placeholderTextColor={c.textMuted} value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === "signup" ? "new-password" : "current-password"} textContentType={mode === "signup" ? "newPassword" : "password"} accessibilityLabel="Password" /> : null}
        {error ? <ErrorBox message={error} /> : null}
        {notice ? <View style={{ backgroundColor: c.successBg, padding: 12, borderRadius: 12 }}><Text style={{ color: c.success }}>{notice}</Text></View> : null}
        <Button title={mode === "login" ? "Log in" : mode === "signup" ? "Create account" : "Send reset link"} onPress={submit} loading={busy} />
        <View style={{ alignItems: "center", gap: 14, marginTop: 6 }}>
          {mode !== "login" ? <Link href="/(auth)/login" style={{ color: c.primary, fontWeight: "600", padding: 8 }}>I already have an account</Link> : null}
          {mode !== "signup" ? <Link href="/(auth)/signup" style={{ color: c.primary, fontWeight: "600", padding: 8 }}>Create a free account</Link> : null}
          {mode === "login" ? <Link href="/(auth)/forgot" style={{ color: c.textMuted, padding: 8 }}>Forgot password?</Link> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
