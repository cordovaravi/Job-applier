import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Text } from "react-native";
import { Button, Field, Screen, Subtitle, Title } from "../components/ui";
import { getFirebaseAuth } from "../lib/firebase";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../state/auth";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Otp">;

export default function OtpScreen({ route }: Props) {
  const { phone } = route.params;
  const { firebaseEnabled, signInWithToken } = useAuth();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onVerify = async () => {
    if (!/^\d{4,6}$/.test(code.trim())) {
      setError("Enter the 6-digit code.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (firebaseEnabled) {
        // Real flow: a verification id from signInWithPhoneNumber would be
        // confirmed here; the resulting Firebase ID token is the bearer token.
        const auth = getFirebaseAuth();
        const idToken = await auth?.currentUser?.getIdToken();
        if (!idToken) throw new Error("Firebase session not established.");
        await signInWithToken(idToken);
      } else {
        // Dev bypass: API trusts the phone number as the uid.
        await signInWithToken(phone);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen style={{ justifyContent: "center" }}>
      <Title>Enter code</Title>
      <Subtitle>We sent a 6-digit code to {phone}.</Subtitle>
      <Field
        placeholder="123456"
        keyboardType="number-pad"
        autoFocus
        maxLength={6}
        value={code}
        onChangeText={setCode}
      />
      {error && <Text style={{ color: theme.danger, marginBottom: 10 }}>{error}</Text>}
      <Button title="Verify & continue" onPress={onVerify} loading={loading} />
    </Screen>
  );
}
