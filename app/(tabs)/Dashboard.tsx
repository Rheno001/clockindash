import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    StatusBar,
    Image,
    ScrollView,
    Alert,
    ActivityIndicator,
} from "react-native";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { clockIn, clockOut, getAttendanceStatus, setAuthToken } from "../services/api";
import { getToken } from "../services/auth";

interface UserData {
    name: string;
    email: string;
    role: string;
    department_id: string;
    profile_pic_url?: string;
    stats_score?: number;
    leave_balance?: number;
}

interface AttendanceStatus {
    isClockedIn: boolean;
    clockInTime?: string;
    clockOutTime?: string;
}

export default function DashboardScreen() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [clockInTime, setClockInTime] = useState<string | null>(null);
    const [userData, setUserData] = useState<UserData | null>(null);

    // Update clock every second
    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    // Check if user is logged in and load attendance status
    useEffect(() => {
        checkAuthAndLoadData();
    }, []);

    const checkAuthAndLoadData = async () => {
        const token = await getToken();
        if (!token) {
            Alert.alert("Not Logged In", "Please log in to access the dashboard", [
                { text: "OK", onPress: () => router.push("/Login") },
            ]);
            return;
        }

        // FIX: Ensure token is set in API client
        setAuthToken(token);

        // Load attendance status
        loadAttendanceStatus();
    };

    const loadAttendanceStatus = async () => {
        try {
            const { data } = await getAttendanceStatus() as { data: AttendanceStatus };
            if (data?.isClockedIn) {
                setIsClockedIn(true);
                setClockInTime(data?.clockInTime || null);
            }
        } catch (error: any) {
            console.log("Could not load attendance status:", error?.response?.data);
            // It's okay if this fails, user might not have clocked in yet
        }
    };

    const getLocation = async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Denied', 'Permission to access location was denied. Location is required for attendance.');
                return null;
            }

            const location = await Location.getCurrentPositionAsync({});
            return {
                latitude: location.coords.latitude,
                longitude: location.coords.longitude
            };
        } catch (error) {
            console.error("Error getting location:", error);
            Alert.alert("Location Error", "Failed to get current location. Please ensure GPS is enabled.");
            return null;
        }
    };

    const handleClockIn = async () => {
        setLoading(true);
        try {
            // Get location first
            const location = await getLocation();
            if (!location) {
                setLoading(false);
                return;
            }

            const { data } = await clockIn(location);
            console.log("Clock-in response:", data);
            setIsClockedIn(true);
            setClockInTime(new Date().toISOString());
            Alert.alert(
                "Clocked In! ✓",
                `Welcome! You clocked in at ${formatTime(new Date())}\nLocation: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}`,
                [{ text: "OK" }]
            );
        } catch (error: any) {
            console.error("Clock-in error:", error?.response?.data);
            const errorMsg =
                error?.response?.data?.message || "Failed to clock in. Please try again.";
            Alert.alert("Clock-In Failed", errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const handleClockOut = async () => {
        Alert.alert(
            "Clock Out",
            "Are you sure you want to clock out?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Clock Out",
                    style: "destructive",
                    onPress: async () => {
                        setLoading(true);
                        try {
                            // Get location first
                            const location = await getLocation();
                            if (!location) {
                                setLoading(false);
                                return;
                            }

                            const { data } = await clockOut(location);
                            console.log("Clock-out response:", data);
                            setIsClockedIn(false);
                            const clockOutTime = new Date();
                            Alert.alert(
                                "Clocked Out! ✓",
                                `You clocked out at ${formatTime(clockOutTime)}\nLocation: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}\n\nHave a great day!`,
                                [{ text: "OK" }]
                            );
                            setClockInTime(null);
                        } catch (error: any) {
                            console.error("Clock-out error:", error?.response?.data);
                            const errorMsg =
                                error?.response?.data?.message ||
                                "Failed to clock out. Please try again.";
                            Alert.alert("Clock-Out Failed", errorMsg);
                        } finally {
                            setLoading(false);
                        }
                    },
                },
            ]
        );
    };

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
        });
    };

    const formatDate = (date: Date) => {
        return date.toLocaleDateString("en-US", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor="#008751" />

            <ScrollView showsVerticalScrollIndicator={false}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerTop}>
                        <View>
                            <Text style={styles.greeting}>Welcome Back!</Text>
                            <Text style={styles.userName}>URNI Team Member</Text>
                        </View>
                        <TouchableOpacity style={styles.profileButton}>
                            <Ionicons name="person-circle-outline" size={40} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {/* Live Clock */}
                    <View style={styles.clockCard}>
                        <Ionicons name="time-outline" size={24} color="#008751" />
                        <View style={styles.clockInfo}>
                            <Text style={styles.currentTime}>{formatTime(currentTime)}</Text>
                            <Text style={styles.currentDate}>{formatDate(currentTime)}</Text>
                        </View>
                    </View>
                </View>

                {/* Status Card */}
                <View style={styles.statusCard}>
                    <View style={styles.statusHeader}>
                        <View
                            style={[
                                styles.statusIndicator,
                                isClockedIn ? styles.statusActive : styles.statusInactive,
                            ]}
                        />
                        <Text style={styles.statusText}>
                            {isClockedIn ? "Currently Clocked In" : "Not Clocked In"}
                        </Text>
                    </View>
                    {isClockedIn && clockInTime && (
                        <View style={styles.clockInInfo}>
                            <Feather name="clock" size={16} color="#666" />
                            <Text style={styles.clockInText}>
                                Clocked in at {formatTime(new Date(clockInTime))}
                            </Text>
                        </View>
                    )}
                </View>

                {/* Clock In/Out Buttons */}
                <View style={styles.actionSection}>
                    <Text style={styles.sectionTitle}>Attendance</Text>

                    {!isClockedIn ? (
                        <TouchableOpacity
                            style={[styles.clockInButton, loading && styles.buttonDisabled]}
                            onPress={handleClockIn}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <View style={styles.buttonIconContainer}>
                                        <Ionicons name="log-in-outline" size={28} color="#fff" />
                                    </View>
                                    <View style={styles.buttonTextContainer}>
                                        <Text style={styles.buttonTitle}>Clock In</Text>
                                        <Text style={styles.buttonSubtitle}>Start your workday</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={24} color="#fff" />
                                </>
                            )}
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity
                            style={[styles.clockOutButton, loading && styles.buttonDisabled]}
                            onPress={handleClockOut}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <View style={styles.buttonIconContainer}>
                                        <Ionicons name="log-out-outline" size={28} color="#fff" />
                                    </View>
                                    <View style={styles.buttonTextContainer}>
                                        <Text style={styles.buttonTitle}>Clock Out</Text>
                                        <Text style={styles.buttonSubtitle}>End your workday</Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={24} color="#fff" />
                                </>
                            )}
                        </TouchableOpacity>
                    )}
                </View>

                {/* Quick Stats */}
                <View style={styles.statsSection}>
                    <Text style={styles.sectionTitle}>Quick Stats</Text>
                    <View style={styles.statsGrid}>
                        <View style={styles.statCard}>
                            <View style={styles.statIconContainer}>
                                <Ionicons name="calendar-outline" size={24} color="#008751" />
                            </View>
                            <Text style={styles.statValue}>20</Text>
                            <Text style={styles.statLabel}>Days Present</Text>
                        </View>

                        <View style={styles.statCard}>
                            <View style={styles.statIconContainer}>
                                <Ionicons name="time-outline" size={24} color="#f59e0b" />
                            </View>
                            <Text style={styles.statValue}>5</Text>
                            <Text style={styles.statLabel}>Late Arrivals</Text>
                        </View>

                        <View style={styles.statCard}>
                            <View style={styles.statIconContainer}>
                                <Ionicons name="sunny-outline" size={24} color="#3b82f6" />
                            </View>
                            <Text style={styles.statValue}>20</Text>
                            <Text style={styles.statLabel}>Leave Balance</Text>
                        </View>

                        <View style={styles.statCard}>
                            <View style={styles.statIconContainer}>
                                <Ionicons name="trophy-outline" size={24} color="#ef4444" />
                            </View>
                            <Text style={styles.statValue}>100</Text>
                            <Text style={styles.statLabel}>Score</Text>
                        </View>
                    </View>
                </View>

                {/* Quick Actions */}
                <View style={styles.quickActionsSection}>
                    <Text style={styles.sectionTitle}>Quick Actions</Text>
                    <TouchableOpacity style={styles.actionItem}>
                        <View style={styles.actionIconContainer}>
                            <Ionicons name="document-text-outline" size={24} color="#008751" />
                        </View>
                        <Text style={styles.actionText}>View Attendance History</Text>
                        <Ionicons name="chevron-forward" size={20} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionItem}>
                        <View style={styles.actionIconContainer}>
                            <Ionicons name="calendar-outline" size={24} color="#008751" />
                        </View>
                        <Text style={styles.actionText}>Request Leave</Text>
                        <Ionicons name="chevron-forward" size={20} color="#999" />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.actionItem}>
                        <View style={styles.actionIconContainer}>
                            <Ionicons name="settings-outline" size={24} color="#008751" />
                        </View>
                        <Text style={styles.actionText}>Settings</Text>
                        <Ionicons name="chevron-forward" size={20} color="#999" />
                    </TouchableOpacity>

                    {/* Temporary Button for Branch Creation */}
                    <TouchableOpacity
                        style={styles.actionItem}
                        onPress={() => router.push("/create-branch")}
                    >
                        <View style={styles.actionIconContainer}>
                            <Ionicons name="business-outline" size={24} color="#008751" />
                        </View>
                        <Text style={styles.actionText}>Create Branch (Admin)</Text>
                        <Ionicons name="chevron-forward" size={20} color="#999" />
                    </TouchableOpacity>

                    {/* Department Management Button */}
                    <TouchableOpacity
                        style={styles.actionItem}
                        onPress={() => router.push("/manage-departments")}
                    >
                        <View style={styles.actionIconContainer}>
                            <Ionicons name="briefcase-outline" size={24} color="#008751" />
                        </View>
                        <Text style={styles.actionText}>Manage Departments (Admin)</Text>
                        <Ionicons name="chevron-forward" size={20} color="#999" />
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f5f5f5",
    },
    header: {
        backgroundColor: "#008751",
        paddingTop: 20,
        paddingBottom: 30,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
    },
    headerTop: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 20,
    },
    greeting: {
        fontSize: 16,
        color: "#ccffcc",
        fontWeight: "500",
    },
    userName: {
        fontSize: 24,
        color: "#fff",
        fontWeight: "700",
        marginTop: 4,
    },
    profileButton: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        justifyContent: "center",
        alignItems: "center",
    },
    clockCard: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 20,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    clockInfo: {
        marginLeft: 15,
        flex: 1,
    },
    currentTime: {
        fontSize: 28,
        fontWeight: "700",
        color: "#111",
    },
    currentDate: {
        fontSize: 14,
        color: "#666",
        marginTop: 4,
    },
    statusCard: {
        backgroundColor: "#fff",
        marginHorizontal: 20,
        marginTop: 20,
        padding: 20,
        borderRadius: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
    },
    statusHeader: {
        flexDirection: "row",
        alignItems: "center",
    },
    statusIndicator: {
        width: 12,
        height: 12,
        borderRadius: 6,
        marginRight: 10,
    },
    statusActive: {
        backgroundColor: "#10b981",
    },
    statusInactive: {
        backgroundColor: "#ef4444",
    },
    statusText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#111",
    },
    clockInInfo: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: "#f0f0f0",
    },
    clockInText: {
        fontSize: 14,
        color: "#666",
        marginLeft: 8,
    },
    actionSection: {
        paddingHorizontal: 20,
        marginTop: 30,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#111",
        marginBottom: 15,
    },
    clockInButton: {
        backgroundColor: "#008751",
        borderRadius: 16,
        padding: 20,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#008751",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    clockOutButton: {
        backgroundColor: "#ef4444",
        borderRadius: 16,
        padding: 20,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#ef4444",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    buttonIconContainer: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        justifyContent: "center",
        alignItems: "center",
    },
    buttonTextContainer: {
        flex: 1,
        marginLeft: 15,
    },
    buttonTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#fff",
    },
    buttonSubtitle: {
        fontSize: 14,
        color: "rgba(255, 255, 255, 0.8)",
        marginTop: 4,
    },
    statsSection: {
        paddingHorizontal: 20,
        marginTop: 30,
    },
    statsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
    },
    statCard: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 20,
        width: "48%",
        marginBottom: 15,
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
    },
    statIconContainer: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "#f0fdf4",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 12,
    },
    statValue: {
        fontSize: 28,
        fontWeight: "700",
        color: "#111",
    },
    statLabel: {
        fontSize: 13,
        color: "#666",
        marginTop: 4,
        textAlign: "center",
    },
    quickActionsSection: {
        paddingHorizontal: 20,
        marginTop: 30,
        marginBottom: 30,
    },
    actionItem: {
        backgroundColor: "#fff",
        borderRadius: 12,
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    actionIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#f0fdf4",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 15,
    },
    actionText: {
        flex: 1,
        fontSize: 16,
        color: "#111",
        fontWeight: "500",
    },
});
