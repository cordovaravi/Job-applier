import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as DocumentPicker from "expo-document-picker";
import React, { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Button, Card, Screen, Subtitle, Title } from "../components/ui";
import { api } from "../lib/api";
import type { RootStackParamList } from "../navigation";
import { useAuth } from "../state/auth";
import { theme } from "../theme";
import type { ResumeProfile } from "@job-applier/shared";

type Props = NativeStackScreenProps<RootStackParamList, "ResumeUpload">;

export default function ResumeUploadScreen({ navigation }: Props) {
  const { signOut } = useAuth();
  const [profile, setProfile] = useState<ResumeProfile | null>(null);
  const [titles, setTitles] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load an existing parsed resume so returning users skip re-uploading.
  useEffect(() => {
    api
      .getResume()
      .then((r) => {
        setProfile(r.profile);
        setTitles(r.suggestedTitles);
      })
      .catch(() => {});
  }, []);

  const pickAndUpload = async () => {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];

    setLoading(true);
    try {
      const out = await api.uploadResume({
        uri: asset.uri,
        name: asset.name,
        mimeType: asset.mimeType,
      });
      setProfile(out.profile);
      setTitles(out.suggestedTitles);
    } catch (e) {
      const err = e as Error & { status?: number };
      setError(
        err.status === 422
          ? "That looks like a scanned image. Please upload a text-based PDF or DOCX."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Title>Your resume</Title>
        <Subtitle>
          Upload a PDF or DOCX. We parse it with AI to find roles you're qualified for.
        </Subtitle>

        <Button
          title={profile ? "Replace resume" : "Upload resume"}
          onPress={pickAndUpload}
          loading={loading}
        />
        {error && <Text style={{ color: theme.danger, marginTop: 10 }}>{error}</Text>}

        {profile && (
          <Card style={{ marginTop: 18 }}>
            {profile.fullName && (
              <Text style={{ color: theme.text, fontSize: 18, fontWeight: "700" }}>
                {profile.fullName}
              </Text>
            )}
            {profile.headline && (
              <Text style={{ color: theme.muted, marginTop: 2 }}>{profile.headline}</Text>
            )}
            {!!profile.skills?.length && (
              <Text style={{ color: theme.muted, marginTop: 10 }}>
                Skills: {profile.skills.slice(0, 12).join(", ")}
              </Text>
            )}
            <Text style={{ color: theme.text, marginTop: 12, fontWeight: "600" }}>
              Suggested roles
            </Text>
            <View style={{ marginTop: 4 }}>
              {titles.map((t) => (
                <Text key={t} style={{ color: theme.muted, marginTop: 2 }}>
                  • {t}
                </Text>
              ))}
            </View>
          </Card>
        )}

        {profile && (
          <Button
            title="Choose a role →"
            onPress={() => navigation.navigate("JobTitles", { titles })}
          />
        )}

        <View style={{ height: 24 }} />
        <Button title="Sign out" variant="ghost" onPress={signOut} />
      </ScrollView>
    </Screen>
  );
}
