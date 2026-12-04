import React, { useCallback, useState } from "react";
import { View, Text, Pressable, ScrollView, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useAuth } from "../../auth/AuthContext";
import { listAllFeedback, listUsers } from "../../admin/store";
import AdminGuard from "./AdminGuard";
import Card from "../../components/Card";
import { colors, spacing, typography } from "../../utils/theme";

function Stat({ label, value }) {
  return (
    <Card style={{ flex: 1, alignItems: "center" }}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={typography.muted}>{label}</Text>
    </Card>
  );
}

function Row({ label, hint, onPress }) {
  return (
    <Pressable onPress={onPress} style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={typography.h3}>{label}</Text>
        <Text style={typography.muted}>{hint}</Text>
      </View>
      <Text style={{ color: colors.textMuted }}>›</Text>
    </Pressable>
  );
}

export default function AdminHomeScreen({ navigation }) {
  const { user } = useAuth();
  const [stats, setStats] = useState({ open: 0, users: 0, blocked: 0 });

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      (async () => {
        const f = await listAllFeedback(user.id);
        const u = await listUsers(user.id);
        if (!alive || !f.ok || !u.ok) return;
        setStats({
          open: f.items.filter((i) => i.status === "Open").length,
          users: u.users.length,
          blocked: u.users.filter((x) => x.blocked).length,
        });
      })();
      return () => {
        alive = false;
      };
    }, [user.id])
  );

  return (
    <AdminGuard>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <View style={{ flexDirection: "row", gap: spacing.sm }}>
          <Stat label="Open items" value={stats.open} />
          <Stat label="Users" value={stats.users} />
          <Stat label="Blocked" value={stats.blocked} />
        </View>
        <Card>
          <Row label="💬 Issues & Suggestions" hint="Review, set status, and reply" onPress={() => navigation.navigate("AdminFeedback")} />
          <Row label="🛍️ Cricket Marketplace Requests" hint="Approve or reject marketplace listings" onPress={() => navigation.navigate("AdminMarketplace")} />
          <Row label="🚩 Reports" hint="Chat and marketplace reports from users" onPress={() => navigation.navigate("AdminReports")} />
          <Row label="🛠️ Fix duplicate contacts" hint="Find and fix players sharing a mobile number or email" onPress={() => navigation.navigate("FixContacts")} />
          <Row label="📣 App sponsors" hint="Add sponsors shown on matches in a city" onPress={() => navigation.navigate("AdminSponsors")} />
          <Row label="👥 Registered Users" hint="View, edit, make admin, or block" onPress={() => navigation.navigate("AdminUsers")} />
          <Row label="🔎 All players, teams & tournaments" hint="Search everything, then edit or delete" onPress={() => navigation.navigate("AdminRecords")} />
          <Row label="📁 What I created" hint="Players, teams and tournaments I own" onPress={() => navigation.navigate("AdminMyRecords")} />
          <Row label="🕒 User activity log" hint="Logins, screen visits, features used and actions, by date" onPress={() => navigation.navigate("AdminActivity")} />
        </Card>
      </ScrollView>
    </AdminGuard>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: colors.background },
  // The list is taller than a phone screen, so it scrolls; the bottom padding keeps the last row clear of the tab bar.
  container: { padding: spacing.md, paddingBottom: spacing.xl * 2 },
  statValue: { fontSize: 22, fontWeight: "800", color: colors.primary },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
});
