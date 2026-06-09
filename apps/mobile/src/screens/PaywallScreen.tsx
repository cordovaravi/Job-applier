import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useEffect, useState } from "react";
import { Alert, Text, View } from "react-native";
import type { QuotaView } from "@job-applier/shared";
import { Button, Card, Screen, Subtitle, Title } from "../components/ui";
import { api } from "../lib/api";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Paywall">;

export default function PaywallScreen({ navigation }: Props) {
  const [quota, setQuota] = useState<QuotaView | null>(null);

  useEffect(() => {
    api.quota().then(setQuota).catch(() => {});
  }, []);

  const subscribe = () => {
    // In production this triggers the RevenueCat purchase flow (App Store /
    // Play billing). RevenueCat's webhook then activates the subscription.
    Alert.alert(
      "Subscribe",
      "This is where RevenueCat's purchase sheet opens (App Store / Google Play billing).",
      [{ text: "OK" }]
    );
  };

  return (
    <Screen style={{ justifyContent: "center" }}>
      <Title>You're out of free applies</Title>
      <Subtitle>
        {quota
          ? `You've used ${quota.freeUsed} of ${quota.freeLimit} free applications.`
          : "You've used all your free applications."}{" "}
        Go premium to apply to unlimited high-paying roles.
      </Subtitle>

      <Card>
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: "700" }}>Premium</Text>
        <Text style={{ color: theme.muted, marginTop: 6 }}>
          • Unlimited auto-applications{"\n"}• Priority worker queue{"\n"}• US / UK / Canada
          premium listings
        </Text>
        <View style={{ marginTop: 14 }}>
          <Button title="Subscribe" onPress={subscribe} />
        </View>
      </Card>

      <Button title="Maybe later" variant="ghost" onPress={() => navigation.goBack()} />
    </Screen>
  );
}
