import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { setAuthToken, clearAuthToken } from "./api";

const TOKEN_KEY = "urni_jwt";

// Check if we're on web platform
const isWeb = Platform.OS === "web";

export async function saveToken(token: string) {
  try {
    if (isWeb) {
      // Use localStorage for web
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(TOKEN_KEY, token);
      }
    } else {
      // Use SecureStore for native platforms
      await SecureStore.setItemAsync(TOKEN_KEY, token, { requireAuthentication: false });
    }
    setAuthToken(token);
    return true;
  } catch (e) {
    console.error("Failed to save token:", e);
    return false;
  }
}

export async function getToken(): Promise<string | null> {
  try {
    if (isWeb) {
      // Use localStorage for web
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(TOKEN_KEY);
      }
      return null;
    } else {
      // Use SecureStore for native platforms
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      return token;
    }
  } catch (e) {
    console.error("Failed to get token:", e);
    return null;
  }
}

export async function removeToken() {
  try {
    if (isWeb) {
      // Use localStorage for web
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(TOKEN_KEY);
      }
    } else {
      // Use SecureStore for native platforms
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    clearAuthToken();
  } catch (e) {
    console.error("Failed to remove token:", e);
  }
}

export async function initAuthFromStore() {
  const token = await getToken();
  if (token) setAuthToken(token);
}

export default { saveToken, getToken, removeToken, initAuthFromStore };

