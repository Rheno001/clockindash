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
        window.localStorage.removeItem(ROLE_KEY); // Also remove role
        window.localStorage.removeItem(USER_ID_KEY); // Also remove user ID
      }
    } else {
      // Use SecureStore for native platforms
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(ROLE_KEY); // Also remove role
      await SecureStore.deleteItemAsync(USER_ID_KEY); // Also remove user ID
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

const ROLE_KEY = "urni_user_role";
const USER_ID_KEY = "urni_user_id";

export async function saveUserRole(role: string) {
  try {
    if (isWeb) {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(ROLE_KEY, role);
      }
    } else {
      await SecureStore.setItemAsync(ROLE_KEY, role, { requireAuthentication: false });
    }
  } catch (e) {
    console.error("Failed to save user role:", e);
  }
}

export async function getUserRole(): Promise<string | null> {
  try {
    if (isWeb) {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(ROLE_KEY);
      }
      return null;
    } else {
      return await SecureStore.getItemAsync(ROLE_KEY);
    }
  } catch (e) {
    console.error("Failed to get user role:", e);
    return null;
  }
}

export async function saveUserId(userId: string) {
  try {
    if (isWeb) {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(USER_ID_KEY, userId);
      }
    } else {
      await SecureStore.setItemAsync(USER_ID_KEY, userId, { requireAuthentication: false });
    }
  } catch (e) {
    console.error("Failed to save user ID:", e);
  }
}

export async function getUserId(): Promise<string | null> {
  try {
    if (isWeb) {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(USER_ID_KEY);
      }
      return null;
    } else {
      return await SecureStore.getItemAsync(USER_ID_KEY);
    }
  } catch (e) {
    console.error("Failed to get user ID:", e);
    return null;
  }
}

export default { saveToken, getToken, removeToken, initAuthFromStore, saveUserRole, getUserRole, saveUserId, getUserId };

