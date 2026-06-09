import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button, Field, Screen, Subtitle, Title } from "../components/ui";
import type { RootStackParamList } from "../navigation";
import { theme } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "JobTitles">;

const COUNTRIES: { code: string; label: string }[] = [
  { code: "US", label: "🇺🇸 United States" },
  { code: "GB", label: "🇬🇧 United Kingdom" },
  { code: "CA", label: "🇨🇦 Canada" },
];

export default function JobTitlesScreen({ navigation, route }: Props) {
  const suggested = route.params?.titles ?? [];
  const [title, setTitle] = useState(suggested[0] ?? "");
  const [country, setCountry] = useState("US");

  return (
    <Screen>
      <ScrollView showsVerticalScrollIndicator={false}>
        <Title>What role?</Title>
        <Subtitle>Pick a suggested role or type your own, then choose a country.</Subtitle>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {suggested.map((t) => (
            <Pressable
              key={t}
              onPress={() => setTitle(t)}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: title === t ? theme.primary : theme.border,
                backgroundColor: title === t ? theme.primary + "22" : "transparent",
              }}
            >
              <Text style={{ color: title === t ? theme.text : theme.muted }}>{t}</Text>
            </Pressable>
          ))}
        </View>

        <Field placeholder="Job title" value={title} onChangeText={setTitle} />

        <Text style={{ color: theme.text, fontWeight: "600", marginTop: 8, marginBottom: 8 }}>
          Country
        </Text>
        {COUNTRIES.map((c) => (
          <Pressable
            key={c.code}
            onPress={() => setCountry(c.code)}
            style={{
              padding: 14,
              borderRadius: theme.radius,
              borderWidth: 1,
              borderColor: country === c.code ? theme.primary : theme.border,
              backgroundColor: country === c.code ? theme.primary + "22" : theme.card,
              marginBottom: 10,
            }}
          >
            <Text style={{ color: theme.text, fontSize: 16 }}>{c.label}</Text>
          </Pressable>
        ))}

        <Button
          title="Find jobs"
          disabled={!title.trim()}
          onPress={() => navigation.navigate("JobList", { title: title.trim(), country })}
        />
      </ScrollView>
    </Screen>
  );
}
