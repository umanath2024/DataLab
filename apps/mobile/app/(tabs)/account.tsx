import { useEffect, useState } from "react";
import { Linking, ScrollView, TextInput } from "react-native";
import { api, WEB_URL } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { Button, Card, T } from "@/components/ui";

export default function Account() {
  const { session, signOut } = useAuth();
  const { c } = useTheme();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { api.getDashboard().then((d) => setName(d.displayName ?? "")).catch(() => {}); }, []);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
      <Card style={{ gap: 10 }}>
        <T bold size={17}>Profile</T>
        <T muted size={14}>Signed in as {session?.user.email}</T>
        <TextInput value={name} onChangeText={setName} maxLength={60} placeholder="Display name" placeholderTextColor={c.textMuted} accessibilityLabel="Display name"
          style={{ borderWidth: 1, borderColor: c.border, borderRadius: 12, minHeight: 48, paddingHorizontal: 14, fontSize: 16, color: c.text }} />
        <Button title="Save" onPress={async () => { try { await api.updateProfile(name); setMsg("Saved."); } catch (e) { setMsg((e as Error).message); } }} />
        {msg ? <T size={14} style={{ color: c.primary }}>{msg}</T> : null}
      </Card>
      <Card style={{ gap: 8 }}>
        <T bold size={17}>Sync</T>
        <T muted size={14}>Your progress, bookmarks and attempts are stored in your account and appear on the website and on any phone where you log in.</T>
      </Card>
      <Card style={{ gap: 8 }}>
        <T bold size={17}>Privacy</T>
        <T muted size={14}>We store your email, display name and practice activity only. No ads, no tracking, no location, camera or contacts access.</T>
        {WEB_URL ? <Button title="Open SAT DataLab on the web" variant="ghost" onPress={() => Linking.openURL(WEB_URL)} /> : null}
      </Card>
      <Button title="Log out" variant="danger" onPress={signOut} />
    </ScrollView>
  );
}
