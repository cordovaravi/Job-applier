import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Text, View } from "react-native";
import type { Job } from "@job-applier/shared";
import { Button, Card } from "../components/ui";
import { api } from "../lib/api";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "JobList">;

function salaryLabel(job: Job): string | null {
  if (job.salaryMinUsd && job.salaryMaxUsd)
    return `$${(job.salaryMinUsd / 1000).toFixed(0)}k–$${(job.salaryMaxUsd / 1000).toFixed(0)}k`;
  if (job.salaryMaxUsd) return `up to $${(job.salaryMaxUsd / 1000).toFixed(0)}k`;
  return null;
}

export default function JobListScreen({ navigation, route }: Props) {
  const { title, country } = route.params;
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState<string | null>(null);
  const [applied, setApplied] = useState<Set<string>>(new Set());

  useEffect(() => {
    api
      .searchJobs(title, country)
      .then((r) => setJobs(r.jobs))
      .catch((e) => Alert.alert("Search failed", e.message))
      .finally(() => setLoading(false));
  }, [title, country]);

  const onApply = useCallback(
    async (job: Job) => {
      setApplying(job.id);
      try {
        await api.apply(job.id);
        setApplied((prev) => new Set(prev).add(job.id));
        Alert.alert(
          "Application queued",
          "Our worker is applying for you. Track progress under Applications.",
          [{ text: "View", onPress: () => navigation.navigate("Applications") }, { text: "OK" }]
        );
      } catch (e) {
        const err = e as Error & { code?: string };
        if (err.code === "QUOTA_EXCEEDED") {
          navigation.navigate("Paywall");
        } else {
          Alert.alert("Could not apply", err.message);
        }
      } finally {
        setApplying(null);
      }
    },
    [navigation]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: "center" }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <FlatList
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16 }}
      data={jobs}
      keyExtractor={(j) => j.id}
      ListHeaderComponent={
        <Button
          title="View my applications"
          variant="ghost"
          onPress={() => navigation.navigate("Applications")}
        />
      }
      ListEmptyComponent={
        <Text style={{ color: theme.muted, textAlign: "center", marginTop: 40 }}>
          No premium {title} roles found in {country} right now.
        </Text>
      }
      renderItem={({ item }) => {
        const sal = salaryLabel(item);
        const isApplied = applied.has(item.id);
        return (
          <Card>
            <Text style={{ color: theme.text, fontSize: 17, fontWeight: "700" }}>
              {item.title}
            </Text>
            <Text style={{ color: theme.muted, marginTop: 2 }}>
              {item.company} · {item.location}
            </Text>
            {sal && (
              <Text style={{ color: theme.success, marginTop: 6, fontWeight: "600" }}>{sal}</Text>
            )}
            <View style={{ marginTop: 12 }}>
              <Button
                title={isApplied ? "Applied ✓" : "Apply automatically"}
                onPress={() => onApply(item)}
                loading={applying === item.id}
                disabled={isApplied}
              />
            </View>
          </Card>
        );
      }}
    />
  );
}
