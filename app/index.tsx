// app/index.tsx - Splash Screen
import React, { useEffect } from "react";
import {
    View,
    Text,
    StyleSheet,
    SafeAreaView,
    StatusBar,
    Image,
    ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";

const SplashScreen = () => {
    const router = useRouter();

    useEffect(() => {
        // Navigate to login after 2 seconds
        const timer = setTimeout(() => {
            router.replace("/(tabs)/Login");
        }, 2000);

        // Cleanup timer on unmount
        return () => clearTimeout(timer);
    }, []);

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#008751" />

            <View style={styles.content}>
                <View style={styles.logoBox}>
                    <Image
                        source={require("../assets/images/URNI.png")}
                        style={{ width: 200, height: 200 }}
                        resizeMode="contain"
                    />
                </View>

                <Text style={styles.title}>Welcome to URNI!</Text>
                <Text style={styles.subtitle}>
                    Change begins With us.{"\n"}Together, we&apos;re shaping Nigeria&apos;s narrative
                </Text>

                <ActivityIndicator
                    size="large"
                    color="#008751"
                    style={styles.loader}
                />
            </View>
        </SafeAreaView>
    );
};

export default SplashScreen;

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#fff",
    },
    content: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 24,
    },
    logoBox: {
        justifyContent: "center",
        alignItems: "center",
        width: 250,
        height: 250,
        marginBottom: 20,
    },
    title: {
        fontSize: 32,
        fontWeight: "bold",
        color: "#13af45ff",
        marginBottom: 16,
        textAlign: "center",
    },
    subtitle: {
        fontSize: 16,
        color: "#000000ff",
        textAlign: "center",
        marginBottom: 40,
        lineHeight: 24,
    },
    loader: {
        marginTop: 20,
    },
});
