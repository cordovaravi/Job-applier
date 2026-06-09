import { DarkTheme, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import React from "react";
import { ActivityIndicator, View } from "react-native";
import { AuthProvider, useAuth } from "./src/state/auth";
import { theme } from "./src/theme";
import type { RootStackParamList } from "./src/navigation";

import PhoneAuthScreen from "./src/screens/PhoneAuthScreen";
import OtpScreen from "./src/screens/OtpScreen";
import ResumeUploadScreen from "./src/screens/ResumeUploadScreen";
import JobTitlesScreen from "./src/screens/JobTitlesScreen";
import JobListScreen from "./src/screens/JobListScreen";
import ApplicationsScreen from "./src/screens/ApplicationsScreen";
import PaywallScreen from "./src/screens/PaywallScreen";

const Stack = createNativeStackNavigator<RootStackParamList>();

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: theme.bg, card: theme.bg, text: theme.text },
};

function Routes() {
  const { token, ready } = useAuth();

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: "center" }}>
        <ActivityIndicator color={theme.primary} />
      </View>
    );
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.bg },
      }}
    >
      {!token ? (
        <>
          <Stack.Screen name="PhoneAuth" component={PhoneAuthScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Otp" component={OtpScreen} options={{ title: "Verify" }} />
        </>
      ) : (
        <>
          <Stack.Screen name="ResumeUpload" component={ResumeUploadScreen} options={{ title: "Your Resume" }} />
          <Stack.Screen name="JobTitles" component={JobTitlesScreen} options={{ title: "Pick a Role" }} />
          <Stack.Screen name="JobList" component={JobListScreen} options={{ title: "Jobs" }} />
          <Stack.Screen name="Applications" component={ApplicationsScreen} options={{ title: "Applications" }} />
          <Stack.Screen name="Paywall" component={PaywallScreen} options={{ title: "Go Premium" }} />
        </>
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer theme={navTheme}>
        <StatusBar style="light" />
        <Routes />
      </NavigationContainer>
    </AuthProvider>
  );
}
