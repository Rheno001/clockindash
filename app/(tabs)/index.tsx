// app/(tabs)/home.tsx
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  Image,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";

const HomeScreen = () => {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#008751" />

      <View style={styles.header}>
        <View style={styles.logoBox}>
          <Image
            source={require("../../assets/images/URNI.png")}
            style={{ width: 200, height: 200 }}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>Welcome to URNI!</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.subtitle}>Change begins With us.Together, we're shaping Nigeria's narrative</Text>

        {/* Quick Actions */}
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push("/Dashboard")}
        >
          <Feather name="home" size={24} color="#fff" />
          <Text style={styles.actionText}> Dashboard</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push("/About")}
        >
          <Feather name="info" size={24} color="#fff" />
          <Text style={styles.actionText}> About</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push("/Login")}
        >
          <Feather name="log-in" size={24} color="#fff" />
          <Text style={styles.actionText}> Login</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={() => router.push("/Registration")}
        >
          <Feather name="user-plus" size={24} color="#fff" />
          <Text style={styles.actionText}> Registration</Text>
        </TouchableOpacity>

        {/* Example Existing Buttons */}



      </View>


    </SafeAreaView>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  header: {
    backgroundColor: "#ffffffff",
    paddingTop: 60,
    paddingBottom: 40,
    alignItems: "center",
  },
  logoBox: {



    justifyContent: "center",
    alignItems: "center",

    //  backgroundColor:"white",
    width: 350,
    height: 150,
    overflow: "hidden",
  },
  logoText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#f4f4f4ff",

  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#13af45ff",
    fontFamily: "Poppins_700Bold",
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
    marginTop: -190,
  },
  subtitle: {
    fontSize: 15,
    color: "#000000ff",
    marginBottom: 40,
    textAlign: "center",
    fontFamily: "Poppins_700Bold",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#008751",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginBottom: 20,
    width: "100%",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  actionText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 12,
  },
  footer: {
    paddingVertical: 16,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },
  footerText: {
    fontSize: 14,
    color: "#666",
  },
});
