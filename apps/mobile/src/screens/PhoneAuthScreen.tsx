import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { Button, Field, Screen, Subtitle, Title } from "../components/ui";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../state/auth";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "PhoneAuth">;

export default function PhoneAuthScreen({ navigation }: Props) {
  const { firebaseEnabled } = useAuth();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onContinue = () => {
    const trimmed = phone.trim();
    if (!/^\+?\d{7,15}$/.test(trimmed)) {
      setError("Enter a valid phone number with country code, e.g. +14155551234");
      return;
    }
    setError(null);
    // Firebase OTP send happens on the OTP screen (or dev bypass). We pass the
    // phone forward; the OTP screen handles verification.
    navigation.navigate("Otp", { phone: trimmed });
  };

  return (
    <Screen style={{ justifyContent: "center" }}>
      <Title>Auto Job Applier</Title>
      <Subtitle>
        Premium, high-paying roles in the US, UK & Canada — applied to for you. Sign in with
        your phone to get started.
      </Subtitle>

      <Field
        placeholder="+1 415 555 1234"
        keyboardType="phone-pad"
        autoFocus
        value={phone}
        onChangeText={setPhone}
      />
      {error && <Text style={{ color: theme.danger, marginBottom: 10 }}>{error}</Text>}
      <Button title="Send code" onPress={onContinue} />

      {!firebaseEnabled && (
        <View style={{ marginTop: 16 }}>
          <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>
            Dev mode: Firebase isn't configured, so any 6-digit code works and the API trusts
            your phone number as your user id.
          </Text>
        </View>
      )}
    </Screen>
  );
}
