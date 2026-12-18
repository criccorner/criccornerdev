import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, TextInput, Alert, ActivityIndicator, StyleSheet } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { colors, spacing, typography, radius } from "../../utils/theme";
import Card from "../../components/Card";
import Button from "../../components/Button";
import FormField from "../../components/FormField";
import { CATEGORIES, FIELDS, withDerivedWinLoss, winLossProblem } from "../../otherstats/schema";
import { parseOcrBoxes, parseCsv } from "../../otherstats/parse";
import { recognizeItems } from "../../otherstats/ocr";
import { addOtherStats } from "../../otherstats/store";

let uid = 0;
const draftOf = (category, values, kind) => ({ key: ++uid, category: category || "batting", values: { ...(values || {}) }, kind });

export default function UploadOtherStatsScreen({ navigation }) {
  const [source, setSource] = useState("");
  const [drafts, setDrafts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const fromScreenshots = async () => {
    setNote("");
    let res;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm && perm.granted === false) { Alert.alert("Photos not allowed", "Allow CricCorner to open your photos, or use a CSV file instead."); return; }
      res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: 8, quality: 1 });
    } catch (e) { Alert.alert("Couldn't open photos", String((e && e.message) || e)); return; }
    if (!res || res.canceled || !(res.assets || []).length) return;
    setBusy(true);
    const found = [];
    let failed = 0;
    for (const a of res.assets) {
      try {
        const items = await recognizeItems(a.uri);
        const r = parseOcrBoxes(items);
        if (r.category && Object.keys(r.values).length) found.push(draftOf(r.category, r.values, "screenshot"));
        else failed++;
      } catch (e) {
        setBusy(false);
        Alert.alert("Couldn't read the screenshot", String((e && e.message) || e));
        return;
      }
    }
    setBusy(false);
    setDrafts((d) => [...d, ...found]);
    setNote(failed ? `${failed} screenshot${failed === 1 ? "" : "s"} had no stats we could read: add those by hand below.` : found.length ? "Check the numbers below, fix any that were misread, then save." : "");
  };

  const fromCsv = async () => {
    setNote("");
    let DocumentPicker;
    try { DocumentPicker = require("expo-document-picker"); } catch (e) { Alert.alert("Not available yet", "Picking a CSV file needs the latest version of the app."); return; }
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "text/plain", "application/vnd.ms-excel", "*/*"], copyToCacheDirectory: true });
      if (res.canceled || !(res.assets || []).length) return;
      setBusy(true);
      const asset = res.assets[0];
      let text;
      if (asset.file && asset.file.text) text = await asset.file.text(); // web
      else text = await (await fetch(asset.uri)).text();
      const parsed = parseCsv(text);
      setBusy(false);
      if (!parsed.length) { Alert.alert("Nothing found", "We couldn't find any stats in that file. Use column headings such as Mat, Inns, Runs (see the example below)."); return; }
      setDrafts((d) => [...d, ...parsed.map((p) => draftOf(p.category, p.values, "csv"))]);
      setNote("Check the numbers below, then save.");
    } catch (e) { setBusy(false); Alert.alert("Couldn't read the file", String((e && e.message) || e)); }
  };

  const setVal = (key, field, text) => setDrafts((d) => d.map((x) => (x.key === key ? { ...x, values: { ...x.values, [field]: text } } : x)));
  const setCat = (key, category) => setDrafts((d) => d.map((x) => (x.key === key ? { ...x, category } : x)));
  const drop = (key) => setDrafts((d) => d.filter((x) => x.key !== key));

  const save = async () => {
    const cleaned = drafts.map((d) => {
      const values = {};
      for (const f of FIELDS[d.category]) {
        const raw = d.values[f.key];
        if (raw === undefined || raw === null || String(raw).trim() === "") continue;
        const t = String(raw).trim();
        values[f.key] = f.text ? t : Number.isFinite(Number(t.replace("%", ""))) ? Number(t.replace("%", "")) : t;
      }
      return { ...d, values, source: source.trim() || "Other app" };
    }).filter((d) => Object.keys(d.values).length);
    for (const d of cleaned) d.values = withDerivedWinLoss(d.category, d.values);
    const problem = cleaned.map((d) => winLossProblem(d.category, d.values)).find(Boolean);
    if (problem) { Alert.alert("Check the numbers", problem + " Fix it and save again."); return; }
    if (!cleaned.length) { Alert.alert("Nothing to save", "Add a screenshot or a CSV file, or type in some numbers."); return; }
    const bad = cleaned.find((d) => FIELDS[d.category].some((f) => !f.text && d.values[f.key] !== undefined && typeof d.values[f.key] !== "number"));
    if (bad) { Alert.alert("Check the numbers", "Some values aren't numbers. Fix them and save again."); return; }
    setBusy(true);
    try {
      await addOtherStats(cleaned);
      navigation.goBack();
    } catch (e) {
      setBusy(false);
      Alert.alert("Couldn't save", "Check your internet connection and try again. (If this keeps happening, the app owner needs to run the v39 Other Stats SQL.)");
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: spacing.md }} keyboardShouldPersistTaps="handled">
      <FormField label="Where are these stats from? (optional)" value={source} onChangeText={setSource} placeholder="e.g. CricHeroes" />
      <Button title="📷 From screenshots" onPress={fromScreenshots} />
      <View style={{ height: spacing.sm }} />
      <Button title="📄 From a CSV file" onPress={fromCsv} />
      <View style={{ height: spacing.sm }} />
      <Button title="✍️ Type the numbers in" onPress={() => setDrafts((d) => [...d, draftOf("batting", {}, "manual")])} />
      <Text style={[typography.muted, { marginTop: spacing.sm }]}>
        The screenshot or file is read on your phone and thrown away. Only the numbers are saved.
      </Text>
      {busy ? <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.md }} /> : null}
      {note ? <Text style={{ color: colors.primary, fontWeight: "700", marginTop: spacing.md }}>{note}</Text> : null}

      {drafts.map((d) => (
        <Card key={d.key} style={{ marginTop: spacing.md }}>
          <View style={styles.head}>
            <Text style={typography.h3}>Check these numbers</Text>
            <Pressable onPress={() => drop(d.key)} hitSlop={10}><Text style={{ color: colors.danger, fontWeight: "800" }}>Remove</Text></Pressable>
          </View>
          <View style={styles.chips}>
            {CATEGORIES.map((c) => (
              <Pressable key={c.key} onPress={() => setCat(d.key, c.key)} style={[styles.chip, d.category === c.key && styles.chipOn]}>
                <Text style={{ fontWeight: "700", color: d.category === c.key ? "#fff" : colors.text }}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.grid}>
            {FIELDS[d.category].map((f) => (
              <View key={f.key} style={styles.cell}>
                <Text style={styles.cellLabel}>{f.label}</Text>
                <TextInput
                  value={d.values[f.key] === undefined ? "" : String(d.values[f.key])}
                  onChangeText={(t) => setVal(d.key, f.key, t)}
                  keyboardType={f.text ? "default" : "decimal-pad"}
                  style={styles.input}
                  placeholder="-"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            ))}
          </View>
        </Card>
      ))}
      {drafts.length ? <View style={{ marginTop: spacing.lg }}><Button title="Save" onPress={save} disabled={busy} /></View> : null}

      <Card style={{ marginTop: spacing.lg }}>
        <Text style={typography.h3}>CSV example</Text>
        <Text style={[typography.muted, { fontFamily: undefined }]}>{"Mat,Inns,Not out,Runs,Highest,Avg,SR\n174,170,34,3070,101*,22.57,103.12"}</Text>
        <Text style={[typography.muted, { marginTop: spacing.xs }]}>Or one stat per line (Runs,3070), or Category,Label,Value (Batting,Runs,3070) to add several kinds in one file.</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, marginVertical: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6, backgroundColor: colors.surface },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  cell: { width: "31%", flexGrow: 1 },
  cellLabel: { fontSize: 11, color: colors.textMuted, marginBottom: 2 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm || 6, paddingHorizontal: spacing.sm, paddingVertical: 6, color: colors.text, backgroundColor: colors.surface },
});
