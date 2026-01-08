import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    SafeAreaView,
    StatusBar,
    TouchableOpacity,
    ActivityIndicator,
    Alert,
    RefreshControl,
    Switch,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { getCurrentUser, getUserById, setAuthToken, api } from "@/services/api";
import { getToken, getUserId } from "@/services/auth";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";

interface UserProfile {
    id: string;
    _id?: string;
    name: string;
    email: string;
    role: string;
    phone?: string;
    dob?: string;
    department?: {
        id: string;
        name: string;
    };
    branch?: {
        id: string;
        name: string;
        address?: string;
        location_city?: string;
    };
    created_at?: string;
    profile_pic_url?: string;
}

export default function AccountScreen() {
    const router = useRouter();
    const { userRole, logout } = useAuth();
    const { actualTheme, setTheme, colors } = useTheme();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);

    useEffect(() => {
        loadUserProfile();
    }, []);

    const decodeJWT = (token: string): any => {
        try {
            const parts = token.split('.');
            if (parts.length !== 3) return null;

            const decoded = JSON.parse(
                Buffer.from(parts[1], 'base64').toString('utf-8')
            );
            return decoded;
        } catch (error) {
            console.error("Failed to decode JWT:", error);
            return null;
        }
    };

    const loadUserProfile = async () => {
        try {
            setLoading(true);
            const token = await getToken();
            if (!token) {
                Alert.alert("Session Expired", "Please log in again.", [
                    { text: "OK", onPress: () => router.replace("/(tabs)/Login" as any) },
                ]);
                return;
            }
            setAuthToken(token);

            console.log("Loading user profile...");

            let profile = null;

            // Use the specific user ID provided
            const SPECIFIC_USER_ID = "0c215718-d88f-4fa9-90b3-7eabd13f4843";

            // Strategy 1: Try using the specific user ID directly
            try {
                console.log("Fetching profile with specific user ID:", SPECIFIC_USER_ID);
                const userResponse = await getUserById(SPECIFIC_USER_ID) as any;
                console.log("Response received, parsing data...");


                if (userResponse?.data?.data) {
                    profile = userResponse.data.data;
                } else if (userResponse?.data) {
                    profile = userResponse.data;
                } else if (userResponse) {
                    profile = userResponse;
                }

                if (profile && (profile.id || profile._id || profile.name)) {
                    console.log("✓ Profile loaded from /api/users/{id} with specific ID");
                } else {
                    throw new Error("Invalid profile data structure");
                }
            } catch (err: any) {
                console.log("Specific ID failed, trying /api/users/me...", err?.message);

                // Strategy 2: Fallback to /api/users/me
                try {
                    const response = await getCurrentUser() as any;
                    console.log("Response from /api/users/me received");

                    if (response?.data?.data) {
                        profile = response.data.data;
                    } else if (response?.data) {
                        profile = response.data;
                    } else if (response) {
                        profile = response;
                    }

                    if (profile && (profile.id || profile._id || profile.name)) {
                        console.log("✓ Profile loaded from /api/users/me");
                    } else {
                        throw new Error("Invalid profile data from /api/users/me");
                    }
                } catch (meErr: any) {
                    console.log("/api/users/me also failed, trying JWT decode...", meErr?.message);

                    // Strategy 3: Decode JWT token and use that ID
                    try {
                        const decodedToken = decodeJWT(token);
                        if (decodedToken?.id) {
                            console.log("Decoded user ID from token:", decodedToken.id);
                            const tokenUserResponse = await getUserById(decodedToken.id) as any;
                            console.log("Response from /api/users/{tokenId} received");

                            if (tokenUserResponse?.data?.data) {
                                profile = tokenUserResponse.data.data;
                            } else if (tokenUserResponse?.data) {
                                profile = tokenUserResponse.data;
                            } else if (tokenUserResponse) {
                                profile = tokenUserResponse;
                            }

                            if (profile && (profile.id || profile._id || profile.name)) {
                                console.log("✓ Profile loaded from JWT token user ID");
                            }
                        } else {
                            throw new Error("Could not decode user ID from token");
                        }
                    } catch (jwtErr) {
                        console.error("All strategies failed:", jwtErr);
                        throw err; // Throw the original error
                    }
                }
            }

            if (profile && (profile.id || profile._id || profile.name)) {
                setUserProfile(profile);
                console.log("✅ User Profile successfully loaded!");
                console.log("User:", profile.name, "| Role:", profile.role);
            } else {
                console.error("❌ Profile data invalid:", profile);
                throw new Error("No valid profile data received from any endpoint");
            }
        } catch (error: any) {
            console.error("❌ Failed to load profile:", error?.message);
            console.error("Error Status:", error?.response?.status);
            console.error("Error Data:", error?.response?.data);
            console.error("Error URL:", error?.config?.url);

            if (error?.response?.status === 401) {
                Alert.alert("Session Expired", "Please log in again.", [
                    { text: "OK", onPress: () => router.replace("/(tabs)/Login" as any) },
                ]);
            } else if (error?.response?.status === 404) {
                Alert.alert(
                    "Profile Not Found",
                    "The user profile could not be found. This might be because:\n\n• The user ID is incorrect\n• The user has been deleted\n• You don't have permission to view this profile",
                    [
                        { text: "Retry", onPress: loadUserProfile },
                        { text: "Logout", style: "destructive", onPress: () => logout() },
                    ]
                );
            } else {
                Alert.alert(
                    "Error Loading Profile",
                    `Failed to load profile: ${error?.message || "Unknown error"}\n\nPlease check your internet connection and try again.`,
                    [
                        { text: "Retry", onPress: loadUserProfile },
                        { text: "Cancel", style: "cancel" },
                    ]
                );
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        loadUserProfile();
    };

    const handleLogout = () => {
        Alert.alert(
            "Logout",
            "Are you sure you want to logout?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: () => logout()
                }
            ]
        );
    };

    const formatDate = (dateString?: string) => {
        if (!dateString) return "N/A";
        const date = new Date(dateString);
        return date.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
        });
    };

    const getRoleColor = (role: string) => {
        switch (role) {
            case "CEO":
                return "#dc2626";
            case "ME_QC":
                return "#7c3aed";
            case "ADMIN":
                return "#2563eb";
            case "GENERAL_STAFF":
                return "#059669";
            default:
                return "#6b7280";
        }
    };

    const getRoleIcon = (role: string) => {
        switch (role) {
            case "CEO":
                return "shield-crown";
            case "ME_QC":
            case "ADMIN":
                return "shield-account";
            case "GENERAL_STAFF":
                return "account";
            default:
                return "account-circle";
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#008751" />
                    <Text style={styles.loadingText}>Loading profile...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!userProfile) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.errorContainer}>
                    <Ionicons name="alert-circle-outline" size={64} color="#dc2626" />
                    <Text style={styles.errorText}>Failed to load profile</Text>
                    <TouchableOpacity style={styles.retryButton} onPress={loadUserProfile}>
                        <Text style={styles.retryButtonText}>Retry</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={actualTheme === 'dark' ? "light-content" : "light-content"} backgroundColor="#008751" />

            {/* Standard Header with Theme Support - Keeping the green header for brand identity */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>My Profile</Text>
                <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                    <Ionicons name="log-out-outline" size={24} color="#fff" />
                </TouchableOpacity>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={["#008751"]} tintColor={colors.primary} />
                }
            >
                {/* Profile Header Card */}
                <View style={[styles.profileHeaderCard, { backgroundColor: colors.card }]}>
                    <View style={styles.avatarContainer}>
                        {userProfile.profile_pic_url ? (
                            <View style={styles.avatar}>
                                {/* Image would go here if available */}
                                <Text style={styles.avatarText}>
                                    {userProfile.name.charAt(0).toUpperCase()}
                                </Text>
                            </View>
                        ) : (
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>
                                    {userProfile.name.charAt(0).toUpperCase()}
                                </Text>
                            </View>
                        )}
                    </View>
                    <Text style={[styles.profileName, { color: colors.text }]}>{userProfile.name}</Text>
                    <View style={[styles.roleBadge, { backgroundColor: getRoleColor(userProfile.role) }]}>
                        <MaterialCommunityIcons
                            name={getRoleIcon(userProfile.role) as any}
                            size={16}
                            color="#fff"
                        />
                        <Text style={styles.roleBadgeText}>{userProfile.role.replace("_", " ")}</Text>
                    </View>
                </View>

                {/* Personal Information Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>PERSONAL INFORMATION</Text>
                    <View style={[styles.card, { backgroundColor: colors.card }]}>
                        <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                            <View style={styles.infoIconContainer}>
                                <Ionicons name="mail-outline" size={20} color="#008751" />
                            </View>
                            <View style={styles.infoContent}>
                                <Text style={styles.infoLabel}>Email</Text>
                                <Text style={[styles.infoValue, { color: colors.text }]}>{userProfile.email}</Text>
                            </View>
                        </View>

                        {userProfile.phone && (
                            <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                                <View style={styles.infoIconContainer}>
                                    <Ionicons name="call-outline" size={20} color="#008751" />
                                </View>
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoLabel}>Phone</Text>
                                    <Text style={[styles.infoValue, { color: colors.text }]}>{userProfile.phone}</Text>
                                </View>
                            </View>
                        )}

                        {userProfile.dob && (
                            <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                                <View style={styles.infoIconContainer}>
                                    <Ionicons name="calendar-outline" size={20} color="#008751" />
                                </View>
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoLabel}>Date of Birth</Text>
                                    <Text style={[styles.infoValue, { color: colors.text }]}>{formatDate(userProfile.dob)}</Text>
                                </View>
                            </View>
                        )}

                        <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                            <View style={styles.infoIconContainer}>
                                <Ionicons name="finger-print-outline" size={20} color="#008751" />
                            </View>
                            <View style={styles.infoContent}>
                                <Text style={styles.infoLabel}>User ID</Text>
                                <Text style={[styles.infoValue, styles.monoText, { color: colors.text }]}>
                                    {userProfile.id || userProfile._id}
                                </Text>
                            </View>
                        </View>
                    </View>
                </View>

                {/* Work Information Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>WORK INFORMATION</Text>
                    <View style={[styles.card, { backgroundColor: colors.card }]}>
                        {userProfile.department && (
                            <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                                <View style={styles.infoIconContainer}>
                                    <MaterialCommunityIcons name="domain" size={20} color="#008751" />
                                </View>
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoLabel}>Department</Text>
                                    <Text style={[styles.infoValue, { color: colors.text }]}>{userProfile.department.name}</Text>
                                </View>
                            </View>
                        )}

                        {userProfile.branch && (
                            <>
                                <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                                    <View style={styles.infoIconContainer}>
                                        <Ionicons name="business-outline" size={20} color="#008751" />
                                    </View>
                                    <View style={styles.infoContent}>
                                        <Text style={styles.infoLabel}>Branch</Text>
                                        <Text style={[styles.infoValue, { color: colors.text }]}>{userProfile.branch.name}</Text>
                                    </View>
                                </View>

                                {userProfile.branch.address && (
                                    <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                                        <View style={styles.infoIconContainer}>
                                            <Ionicons name="location-outline" size={20} color="#008751" />
                                        </View>
                                        <View style={styles.infoContent}>
                                            <Text style={styles.infoLabel}>Branch Address</Text>
                                            <Text style={[styles.infoValue, { color: colors.text }]}>{userProfile.branch.address}</Text>
                                            {userProfile.branch.location_city && (
                                                <Text style={styles.infoSubValue}>
                                                    {userProfile.branch.location_city}
                                                </Text>
                                            )}
                                        </View>
                                    </View>
                                )}
                            </>
                        )}

                        {userProfile.created_at && (
                            <View style={[styles.infoRow, { borderBottomColor: colors.border }]}>
                                <View style={styles.infoIconContainer}>
                                    <Ionicons name="time-outline" size={20} color="#008751" />
                                </View>
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoLabel}>Member Since</Text>
                                    <Text style={[styles.infoValue, { color: colors.text }]}>{formatDate(userProfile.created_at)}</Text>
                                </View>
                            </View>
                        )}
                    </View>
                </View>

                {/* Settings Section */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>SETTINGS</Text>
                    <View style={[styles.card, { backgroundColor: colors.card }]}>
                        <View style={[styles.infoRow, { borderBottomWidth: 0, alignItems: 'center', justifyContent: 'space-between', borderBottomColor: colors.border }]}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                <View style={styles.infoIconContainer}>
                                    <Ionicons name={actualTheme === 'dark' ? "moon" : "moon-outline"} size={20} color="#008751" />
                                </View>
                                <Text style={[styles.infoValue, { color: colors.text }]}>Dark Mode</Text>
                            </View>
                            <Switch
                                trackColor={{ false: "#767577", true: "#008751" }}
                                thumbColor={"#f4f3f4"}
                                ios_backgroundColor="#3e3e3e"
                                onValueChange={(val) => setTheme(val ? 'dark' : 'light')}
                                value={actualTheme === 'dark'}
                            />
                        </View>
                    </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.section}>
                    <TouchableOpacity style={[styles.actionButton, { backgroundColor: colors.card }]} onPress={handleLogout}>
                        <Ionicons name="log-out-outline" size={22} color="#dc2626" />
                        <Text style={styles.actionButtonText}>Logout</Text>
                        <Ionicons name="chevron-forward" size={20} color="#dc2626" />
                    </TouchableOpacity>
                </View>

                <View style={styles.footer}>
                    <Text style={styles.footerText}>URNI App v1.0.0</Text>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f4f6f8",
    },
    loadingContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 15,
        fontSize: 16,
        color: "#666",
    },
    errorContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 30,
    },
    errorText: {
        fontSize: 18,
        color: "#dc2626",
        marginTop: 15,
        marginBottom: 20,
    },
    retryButton: {
        backgroundColor: "#008751",
        paddingVertical: 12,
        paddingHorizontal: 30,
        borderRadius: 8,
    },
    retryButtonText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
    header: {
        backgroundColor: "#008751",
        paddingHorizontal: 20,
        paddingVertical: 20,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: "700",
        color: "#fff",
    },
    logoutButton: {
        padding: 8,
    },
    profileHeaderCard: {
        backgroundColor: "#fff",
        marginTop: -20,
        marginHorizontal: 20,
        borderRadius: 16,
        padding: 30,
        alignItems: "center",
        elevation: 4,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    avatarContainer: {
        marginBottom: 15,
    },
    avatar: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: "#e0f2f1",
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 4,
        borderColor: "#008751",
    },
    avatarText: {
        fontSize: 40,
        fontWeight: "700",
        color: "#008751",
    },
    profileName: {
        fontSize: 24,
        fontWeight: "700",
        color: "#1f2937",
        marginBottom: 10,
    },
    roleBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 6,
        paddingHorizontal: 16,
        borderRadius: 20,
        gap: 6,
    },
    roleBadgeText: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "600",
        textTransform: "uppercase",
    },
    section: {
        marginTop: 20,
        paddingHorizontal: 20,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: "700",
        color: "#9ca3af",
        marginBottom: 10,
        letterSpacing: 1,
    },
    card: {
        backgroundColor: "#fff",
        borderRadius: 12,
        padding: 16,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    infoRow: {
        flexDirection: "row",
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    infoIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#e6f4ea",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 15,
    },
    infoContent: {
        flex: 1,
        justifyContent: "center",
    },
    infoLabel: {
        fontSize: 12,
        color: "#9ca3af",
        marginBottom: 4,
        fontWeight: "500",
    },
    infoValue: {
        fontSize: 16,
        color: "#1f2937",
        fontWeight: "500",
    },
    infoSubValue: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 2,
    },
    monoText: {
        fontFamily: "monospace",
        fontSize: 14,
    },
    actionButton: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        padding: 16,
        borderRadius: 12,
        elevation: 2,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    actionButtonText: {
        flex: 1,
        fontSize: 16,
        color: "#dc2626",
        fontWeight: "600",
        marginLeft: 12,
    },
    footer: {
        alignItems: "center",
        paddingVertical: 30,
    },
    footerText: {
        fontSize: 12,
        color: "#9ca3af",
    },
});
