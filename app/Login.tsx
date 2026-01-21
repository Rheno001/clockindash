import CustomAlert, { AlertType } from "@/components/CustomAlert";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { login, register } from "@/services/api";
import { saveToken, saveUserId, saveUserRole } from "@/services/auth";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, Image, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";


export default function LoginScreen() {
  const router = useRouter();
  const { login: authLogin } = useAuth();
  const { colors, actualTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secure, setSecure] = useState(true);
  const [loading, setLoading] = useState(false);

  // Alert State
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<AlertType>("info");
  const [onAlertConfirm, setOnAlertConfirm] = useState<(() => void) | undefined>(undefined);
  const [alertButtons, setAlertButtons] = useState<any[] | undefined>(undefined);

  const showAlert = (title: string, message: string, type: AlertType = "info", onConfirm?: () => void, buttons?: any[]) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setOnAlertConfirm(() => onConfirm);
    setAlertButtons(buttons);
    setAlertVisible(true);
  };

  const handleLogin = async () => {
    if (!email || !password) {
      showAlert("Error", "Please fill in all fields", "warning");
      return;
    }

    setLoading(true);
    try {
      const { data } = (await login({ email, password })) as any;

      // Save token if returned
      const token = data?.token || data?.accessToken || data?.data?.token;
      if (token) {
        const saved = await saveToken(token);
        if (!saved) {
          showAlert("Warning", "Login successful but failed to save session. You may need to login again.", "warning");
        }
      }

      // Get user details - support both data.data.user and direct data.data structures
      const user = data?.data?.user || data?.data || data || {};
      const userName = user.name || "User";
      const userRole = user.role;
      const userId = user.id || user._id;

      if (userRole) {
        await saveUserRole(userRole);
      }

      if (userId) {
        await saveUserId(userId);
      }

      // Update auth state
      authLogin();

      // Auto-navigate to Dashboard
      router.push("/Dashboard");

      // Show welcome message after navigation
      setTimeout(() => {
        showAlert("Welcome!", `Hello ${userName}! You're now logged in.`, "success");
      }, 500);

    } catch (err: any) {
      const status = err?.response?.status;
      const respData = err?.response?.data;
      const serverMsg = respData?.message || err.message || "Login failed";

      // If 401, offer register options
      if (status === 401) {
        showAlert(
          "Account Not Found",
          `The email "${email}" is not registered or the password is incorrect.\n\nWould you like to create a new account?`,
          "info",
          undefined,
          [
            {
              text: "Register Manually",
              onPress: () => router.push(`/Registration?email=${encodeURIComponent(email)}`),
            },
            {
              text: "Quick Register",
              onPress: () => {
                autoRegisterAndLogin();
              },
            },
            { text: "Cancel", style: "cancel" },
          ]
        );
      } else {
        // Show user-friendly error message only
        showAlert("Login Failed", serverMsg, "error");
      }
    } finally {
      setLoading(false);
    }
  };

  const autoRegisterAndLogin = async () => {
    // Create a minimal registration payload and attempt to register, then login again
    setLoading(true);
    try {
      const nameGuess = email?.split("@")[0] || "User";
      const payload = { name: nameGuess, email, password };

      // Register
      const { data: regData } = (await register(payload)) as any;

      // Login after registration
      const { data: loginData } = (await login({ email, password })) as any;
      const token = loginData?.token || loginData?.accessToken || loginData?.data?.token;

      if (token) {
        await saveToken(token);
      }

      // Update auth state
      authLogin();

      // Auto-navigate to Dashboard
      router.push("/Dashboard");

      // Show success message
      setTimeout(() => {
        showAlert("Success!", "Account created and logged in successfully!", "success");
      }, 500);

    } catch (e: any) {
      const respData = e?.response?.data;
      const errorMsg = respData?.message || e?.message || "Failed to register. Please try manual registration.";
      showAlert("Registration Failed", errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar
        barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
        backgroundColor="transparent"
        translucent={true}
      />
      <View style={styles.innerContainer}>
        <View style={styles.logoBox}>
          <Image
            source={require("../assets/images/URNI.png")}
            style={{ width: 200, height: 200 }}
            resizeMode="contain"
          />
        </View>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Login to continue</Text>

        <View style={[styles.inputContainer, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
          <Ionicons name="mail-outline" size={20} color={colors.icon} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder="Email"
            placeholderTextColor={colors.textSecondary}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View style={[styles.inputContainer, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
          <Ionicons name="lock-closed-outline" size={20} color={colors.icon} />
          <TextInput
            style={[styles.input, { color: colors.text }]}
            placeholder="Password"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry={secure}
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity onPress={() => setSecure(!secure)}>
            <Ionicons
              name={secure ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={colors.icon}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
          onPress={handleLogin}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.loginText}>Login</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity>
          <Text style={styles.forgotPassword}>Forgot Password?</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => router.push("/Registration")}>

        </TouchableOpacity>
      </View>

      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        onClose={() => setAlertVisible(false)}
        onConfirm={onAlertConfirm}
        buttons={alertButtons}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  innerContainer: {
    flex: 1,
    paddingHorizontal: 25,
    justifyContent: "center",
  },
  title: {
    fontSize: 30,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 10,
    color: "#111",
  },
  subtitle: {
    fontSize: 16,
    color: "#555",
    textAlign: "center",
    marginBottom: 40,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f2f2f2",
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 15,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 16,
    color: "#000",
  },
  loginBtn: {
    backgroundColor: "#11b84eff",
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: 10,
  },
  loginText: {
    textAlign: "center",
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  loginBtnDisabled: {
    backgroundColor: "#88d4a8",
    opacity: 0.7,
  },
  logoBox: {



    justifyContent: "center",
    alignItems: "center",

    //  backgroundColor:"white",
    width: 350,
    height: 150,
    overflow: "hidden",
  },
  forgotPassword: {
    marginTop: 15,
    textAlign: "center",
    color: "#1e40af",
    fontSize: 14,
    fontWeight: "500",
  },
  registerLink: {
    marginTop: 10,
    textAlign: "center",
    color: "#11b84eff",
    fontSize: 15,
    fontWeight: "600",
  },
  responseBox: {
    marginTop: 20,
    padding: 12,
    backgroundColor: "#f7f7f7",
    borderRadius: 8,
    maxHeight: 220,
  },
  responseTitle: {
    fontWeight: "700",
    marginBottom: 8,
  },
  responseText: {
    fontSize: 12,
    color: "#333",
  },
});
