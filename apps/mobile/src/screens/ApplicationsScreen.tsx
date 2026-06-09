import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useCallback, useEffect, useState } from "react";
import { FlatList, RefreshControl, Text, View } from "react-native";
import type { ApplicationView } from "@job-applier/shared";
import { Badge, Card } from "../components/ui";
import { api } from "../lib/api";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Applications">;

const STATUS_COLOR: Record<ApplicationView["status"], string> = {
  QUEUED: theme.muted,
  RUNNING: theme.primary,
  SUBMITTED: theme.success,
  NEEDS_HUMAN: theme.warning,
  FAILED: theme.danger,
};

const STATUS_LABEL: Record<ApplicationView["status"], string> = {
  QUEUED: "Queued",
  RUNNING: "Applying…",
  SUBMITTED: "Submitted",
  NEEDS_HUMAN: "Needs you",
  FAILED: "Failed",
};

export default function ApplicationsScreen(_props: Props) {
  const [apps, setApps] = useState<ApplicationView[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.applications();
      setApps(r.applications);
    } catch {
      /* ignore transient */
    }
  }, []);

  // Poll while the screen is open so statuses update live as the worker runs.
  useEffect(() => {
    load();
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load]);

  return (
    <FlatList
      style={{ backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 16 }}
      data={apps}
      keyExtractor={(a) => a.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
          tintColor={theme.primary}
        />
      }
      ListEmptyComponent={
        <Text style={{ color: theme.muted, textAlign: "center", marginTop: 40 }}>
          No applications yet. Apply to a job to see it tracked here.
        </Text>
      }
      renderItem={({ item }) => (
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={{ color: theme.text, fontSize: 16, fontWeight: "700" }}>
                {item.jobTitle}
              </Text>
              <Text style={{ color: theme.muted, marginTop: 2 }}>{item.company}</Text>
            </View>
            <Badge label={STATUS_LABEL[item.status]} color={STATUS_COLOR[item.status]} />
          </View>
          {item.status === "NEEDS_HUMAN" && item.failureReason && (
            <Text style={{ color: theme.warning, marginTop: 10, fontSize: 13 }}>
              {item.failureReason} Tap to finish manually (link saved with your screenshot).
            </Text>
          )}
          {item.status === "FAILED" && item.failureReason && (
            <Text style={{ color: theme.danger, marginTop: 10, fontSize: 13 }}>
              {item.failureReason}
            </Text>
          )}
        </Card>
      )}
    />
  );
}
