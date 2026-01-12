import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { clockIn, clockOut, getAttendanceStatus, getCurrentUser, getMyAttendanceMetrics, getStaffAttendance, setAuthToken } from "@/services/api";
import { getToken, getUserId } from "@/services/auth";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Dimensions,
    Modal,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View
} from "react-native";

const { width: SCREEN_WIDTH } = Dimensions.get('window');



interface WorkSummary {
    hoursWorked: number;
    minutesWorked: number;
    timeInOffice: string;
    clockInTime?: string;
    clockOutTime?: string;
    breakTime?: number;
}

interface StaffAttendance {
    id: string;
    userId: string;
    userName?: string;
    // status: 'ON_TIME' | 'LATE' | 'ABSENT' | 'PRESENT' | 'EARLY_EXIT' | 'ON_LEAVE'; // Updated to match likely backend values
    status: string;
    clockIn: string; // Changed from clock_in_time
    clockOut?: string; // Changed from clock_out_time
    hoursWorked?: string | number;
    branch?: string;
}

export default function DashboardScreen() {
    const router = useRouter();
    const { userRole, logout } = useAuth();
    const { actualTheme, setTheme, colors } = useTheme();
    const [actionLoading, setActionLoading] = useState(false);
    const [isFetching, setIsFetching] = useState(true);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [clockInTime, setClockInTime] = useState<string | null>(null);
    const [userName, setUserName] = useState("Staff Member");
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [userId, setUserId] = useState<string | null>(null);
    const [workSummary, setWorkSummary] = useState<WorkSummary | null>(null);
    const [metrics, setMetrics] = useState<any>(null);

    // Staff attendance data (for CEO/ME_QC)
    const [staffAttendance, setStaffAttendance] = useState<StaffAttendance[]>([]);
    const [userBranchId, setUserBranchId] = useState<string | null>(null);
    const [loadingStaffData, setLoadingStaffData] = useState(false);

    const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

    const fetchData = useCallback(async () => {
        // Don't check loading here, just fetch.
        // If we want to prevent double-fetch on mount, useEffect dependency array handles it.

        try {
            setIsFetching(true);
            const token = await getToken();
            if (!token) {
                router.replace("/(tabs)/Login");
                return;
            }
            setAuthToken(token);

            // 1. Get User Data
            const id = await getUserId();
            let bId = userBranchId;
            if (id) {
                setUserId(id);
                try {
                    const userRes = await getCurrentUser() as any;
                    const userData = userRes?.data?.data || userRes?.data || userRes;
                    if (userData) {
                        if (userData.name) setUserName(userData.name);
                        const fetchedBId = userData.branch_id || (userData.branch && (userData.branch.id || userData.branch._id));
                        if (fetchedBId) {
                            bId = fetchedBId;
                            setUserBranchId(fetchedBId);
                        }
                    }
                } catch (e) {
                    console.log("User fetch failed", e);
                }
            }

            // 2. Load Attendance Status
            try {
                const statusRes = await getAttendanceStatus() as any;
                const statusData = statusRes?.data?.data || statusRes?.data || statusRes;
                if (statusData?.isClockedIn) {
                    setIsClockedIn(true);
                    setClockInTime(statusData?.clockInTime || statusData?.clock_in_time || null);
                }
            } catch (e: any) {
                console.log("Status fetch failed - likely 404 or backend issue", e?.message);
            }

            // 3. Load Personal Metrics
            try {
                const metricsRes = await getMyAttendanceMetrics({ period: '30' }) as any;
                const metricsData = metricsRes?.data?.data?.summary;
                if (metricsData) {
                    setMetrics(metricsData);
                }
            } catch (e) {
                console.log("Metrics fetch failed", e);
            }

            // 3. Load Staff Attendance (if manager)
            const managerRoles = ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'];
            if (userRole && managerRoles.includes(userRole)) {
                try {
                    setLoadingStaffData(true);
                    const response = await getStaffAttendance((isAdmin && !userBranchId) ? undefined : (bId || undefined)) as any;
                    // API returns { data: { records: [...] } } via axios response.data
                    // Safely extract records, ensure it is an array
                    const responseBody = response?.data;
                    const records = Array.isArray(responseBody?.data?.records)
                        ? responseBody.data.records
                        : (Array.isArray(responseBody) ? responseBody : []);

                    setStaffAttendance(records);
                } catch {
                    setStaffAttendance([]);
                } finally {
                    setLoadingStaffData(false);
                }
            }
        } catch (_) {
            console.error("Dashboard load error:", _);
        } finally {
            setIsFetching(false);
        }
    }, [userRole, userBranchId, router, isAdmin]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]); // Only re-fetch if role changes or on mount


    const getLocation = async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Required', 'Location access is mandatory for attendance verification.');
                return null;
            }
            return await Location.getCurrentPositionAsync({});
        } catch {
            Alert.alert("Location Error", "Unable to fetch location. Please check your GPS settings.");
            return null;
        }
    };

    const canClockIn = (): boolean => {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTimeInMinutes = currentHour * 60 + currentMinute;
        const sevenAMInMinutes = 7 * 60; // 420 minutes

        return currentTimeInMinutes >= sevenAMInMinutes;
    };

    const canClockOut = (): boolean => {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const currentTimeInMinutes = currentHour * 60 + currentMinute;
        const sixPMInMinutes = 18 * 60; // 1080 minutes

        return currentTimeInMinutes < sixPMInMinutes;
    };

    const getTimeUntilClockIn = (): string => {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();

        if (currentHour >= 7) return "Available now";

        return `Available in ${7 - currentHour - 1}h ${60 - currentMinute}m`;
    };

    const getTimeUntilClockOutDisabled = (): string => {
        const now = new Date();
        const currentHour = now.getHours();
        const currentMinute = now.getMinutes();
        const timeInMinutes = currentHour * 60 + currentMinute;
        const sixPMInMinutes = 18 * 60;

        if (timeInMinutes < sixPMInMinutes) {
            const minutesUntil6PM = sixPMInMinutes - timeInMinutes;
            const hours = Math.floor(minutesUntil6PM / 60);
            const minutes = minutesUntil6PM % 60;
            return `Clock out available for ${hours}h ${minutes}m`;
        }

        return "Clock out window closed";
    };

    const handleAttendanceAction = async () => {
        // Validation: Check time restrictions
        if (!isClockedIn && !canClockIn()) {
            Alert.alert(
                "⏰ Clock In Not Available",
                `You can only clock in from 7:00 AM onwards.\n${getTimeUntilClockIn()}`,
                [{ text: "OK", style: "cancel" }]
            );
            return;
        }

        if (isClockedIn && !canClockOut()) {
            Alert.alert(
                "⏰ Clock Out Window Closed",
                `You cannot clock out after 6:00 PM.\n${getTimeUntilClockOutDisabled()}`,
                [{ text: "OK", style: "cancel" }]
            );
            return;
        }

        setActionLoading(true);
        try {
            const location = await getLocation();
            if (!location) {
                setActionLoading(false);
                return;
            }

            if (isClockedIn) {
                // Clock Out Logic
                Alert.alert(
                    "Confirm Clock Out",
                    "End your shift for today?",
                    [
                        { text: "Cancel", style: "cancel" },
                        {
                            text: "Confirm",
                            style: "destructive",
                            onPress: async () => {
                                try {
                                    const response = await clockOut({ latitude: location.coords.latitude, longitude: location.coords.longitude }) as any;
                                    const responseData = response?.data;

                                    setIsClockedIn(false);
                                    setClockInTime(null);

                                    // Parse response for detailed feedback - matches user's payload structure
                                    const message = responseData?.message || "Clocked out successfully.";
                                    const data = responseData?.data;

                                    // Build detailed summary message
                                    let detailedMessage = message;

                                    // Calculate and store work summary
                                    let summary: WorkSummary | null = null;
                                    if (data?.start && data?.end) {
                                        summary = calculateWorkSummary(data.start, data.end);
                                        setWorkSummary(summary);

                                        const startTime = new Date(data.start);
                                        const endTime = new Date(data.end);

                                        detailedMessage += `\n\n⏰ Shift Summary:`;
                                        detailedMessage += `\n  Start: ${startTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
                                        detailedMessage += `\n  End: ${endTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}`;
                                        detailedMessage += `\n  📊 Hours Worked: ${summary.hoursWorked}h ${summary.minutesWorked}m`;
                                        detailedMessage += `\n  🏢 Time in Office: ${summary.timeInOffice}`;
                                    }

                                    // Add hours worked from API if available
                                    if (data?.hours_worked !== undefined) {
                                        const hoursWorked = data.hours_worked;
                                        const hoursDisplay = hoursWorked >= 1
                                            ? `${Math.floor(hoursWorked)} hrs ${Math.round((hoursWorked % 1) * 60)} mins`
                                            : `${Math.round(hoursWorked * 60)} mins`;
                                        // Note: only add if not already added from calculation
                                        if (!summary) {
                                            detailedMessage += `\n  ⏱️ Hours Worked: ${hoursDisplay}`;
                                        }
                                    }

                                    // Add branch information
                                    if (data?.branch) {
                                        const branch = data.branch;
                                        detailedMessage += `\n\n📍 Location: ${branch.name}`;
                                        if (branch.address) {
                                            detailedMessage += `\n📫 Address: ${branch.address}`;
                                        }
                                    }

                                    detailedMessage += `\n\nHave a great day!`;

                                    Alert.alert("✅ Clock Out Successful", detailedMessage);
                                } catch (err: any) {
                                    const errorMsg = err?.response?.data?.message || "Failed to clock out.";
                                    Alert.alert("❌ Clock Out Failed", errorMsg);
                                }
                            }
                        }
                    ]
                );
            } else {
                // Clock In Logic
                try {
                    const response = await clockIn({ latitude: location.coords.latitude, longitude: location.coords.longitude }) as any;
                    const responseData = response?.data;

                    console.log("Clock-in response:", JSON.stringify(responseData, null, 2));

                    // Parse the response
                    const message = responseData?.message || "Clocked in successfully.";
                    const attendance = responseData?.data?.attendance;
                    const branch = responseData?.data?.branch;

                    // Update state
                    setIsClockedIn(true);
                    const clockInTimeValue = attendance?.clock_in_time || new Date().toISOString();
                    setClockInTime(clockInTimeValue);

                    // Build detailed message
                    let detailedMessage = message;

                    if (branch) {
                        detailedMessage += `\n\n📍 Branch: ${branch.name}`;
                        if (branch.address) {
                            detailedMessage += `\n📫 Address: ${branch.address}`;
                        }
                    }

                    if (attendance) {
                        const clockInTime = new Date(attendance.clock_in_time);
                        detailedMessage += `\n\n🕐 Time: ${clockInTime.toLocaleTimeString('en-US', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                        })}`;

                        // Show status with appropriate emoji
                        const status = attendance.status;
                        const statusEmoji = status === 'LATE' ? '⚠️' : status === 'ON_TIME' ? '✅' : '📋';
                        detailedMessage += `\n${statusEmoji} Status: ${status}`;

                        if (attendance.user_id && userId) {
                            detailedMessage += `\n👤 User ID: ${attendance.user_id}`;
                        }
                    }

                    // Show success alert with detailed information
                    Alert.alert("✅ Clock In Successful", detailedMessage);

                } catch (err: any) {
                    const errorMsg = err?.response?.data?.message || "Failed to clock in.";
                    Alert.alert("❌ Clock In Failed", errorMsg);
                }
            }
        } catch (error: any) {
            const errorMsg = error?.response?.data?.message || "Operation failed.";
            Alert.alert("❌ Error", errorMsg);
        } finally {
            setActionLoading(false);
        }
    };

    const calculateWorkSummary = (startTime: string, endTime: string): WorkSummary => {
        const start = new Date(startTime);
        const end = new Date(endTime);
        const diffMs = end.getTime() - start.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const hours = Math.floor(diffMins / 60);
        const minutes = diffMins % 60;

        return {
            hoursWorked: hours,
            minutesWorked: minutes,
            timeInOffice: `${hours}h ${minutes}m`,
            clockInTime: startTime,
            clockOutTime: endTime,
            breakTime: 0
        };
    };

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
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

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"} backgroundColor={colors.background} />
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <View style={styles.headerLeft}>
                    <TouchableOpacity
                        style={[styles.menuButton, { backgroundColor: colors.background }]}
                        onPress={() => setIsDrawerOpen(true)}
                    >
                        <Ionicons name="menu-outline" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <View style={styles.headerTextContainer}>
                        <Text style={[styles.headerTitle, { color: colors.text }]}>Workplace</Text>
                        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>{formatDate(currentTime)}</Text>
                    </View>
                </View>
                <TouchableOpacity style={styles.headerRight} onPress={() => setIsDrawerOpen(true)}>
                    <View style={[styles.miniAvatar, { backgroundColor: colors.primary }]}>
                        <Text style={styles.miniAvatarText}>{userName.charAt(0)}</Text>
                    </View>
                </TouchableOpacity>
            </View>

            {/* Sidebar Drawer Modal */}
            <Modal
                visible={isDrawerOpen}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setIsDrawerOpen(false)}
            >
                <View style={styles.drawerOverlay}>
                    <View style={[styles.drawerContent, { backgroundColor: colors.card }]}>
                        {/* Drawer Header - User Info */}
                        <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
                            <View style={[styles.largeAvatar, { backgroundColor: colors.primary }]}>
                                <Text style={styles.largeAvatarText}>{userName.charAt(0)}</Text>
                            </View>
                            <View style={styles.drawerUserText}>
                                <Text style={[styles.drawerUserName, { color: colors.text }]}>{userName}</Text>
                                <Text style={styles.drawerUserRole}>{userRole === 'DEPARTMENT_HEAD' ? 'Dept Head' : userRole || "Employee"}</Text>
                                {userId && (
                                    <Text style={[styles.drawerUserId, { color: colors.textSecondary }]}>ID: {userId}</Text>
                                )}
                            </View>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.drawerScrollable}>
                            <Text style={styles.drawerSectionHeader}>QUICK ACCESS</Text>

                            {/* Quick Access Items */}
                            <View style={styles.drawerList}>
                                {userRole && ['CEO', 'ME_QC', 'ADMIN', 'DEPARTMENT_HEAD', 'HOD', 'GENERAL_STAFF'].includes(userRole) && (
                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/manage-tickets"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <MaterialCommunityIcons name="ticket-confirmation-outline" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Ticket Management</Text>
                                    </TouchableOpacity>
                                )}

                                {userRole && ['CEO', 'ME_QC'].includes(userRole) && (
                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/manage-attendance"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <MaterialCommunityIcons name="clock-check-outline" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Attendance Mgmt</Text>
                                    </TouchableOpacity>
                                )}

                                <TouchableOpacity
                                    style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                    onPress={() => { setIsDrawerOpen(false); router.push("/manage-messages"); }}
                                >
                                    <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="message-text-outline" size={20} color={colors.textSecondary} />
                                    </View>
                                    <Text style={[styles.drawerItemText, { color: colors.text }]}>Messages</Text>
                                    <View style={styles.badgeMini}>
                                        <Text style={styles.badgeMiniText}>1</Text>
                                    </View>
                                </TouchableOpacity>

                                {!userRole || !['CEO', 'ME_QC'].includes(userRole) && (
                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/leave-request"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <MaterialCommunityIcons name="calendar-clock" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Permissions</Text>
                                    </TouchableOpacity>
                                )}

                                <TouchableOpacity style={[styles.drawerItem, { borderBottomColor: colors.border }]}>
                                    <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="file-document-outline" size={20} color={colors.textSecondary} />
                                    </View>
                                    <Text style={[styles.drawerItemText, { color: colors.text }]}>My Reports</Text>
                                </TouchableOpacity>

                                <View style={[styles.drawerItem, { borderBottomColor: colors.border }]}>
                                    <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f0f0f0' }]}>
                                        <Ionicons name={actualTheme === 'dark' ? "moon" : "sunny"} size={20} color={actualTheme === 'dark' ? "#fff" : "#ff9500"} />
                                    </View>
                                    <Text style={[styles.drawerItemText, { color: colors.text }]}>Dark Mode</Text>
                                    <Switch
                                        trackColor={{ false: "#767577", true: "#008751" }}
                                        thumbColor={"#f4f3f4"}
                                        ios_backgroundColor="#3e3e3e"
                                        onValueChange={(val) => setTheme(val ? 'dark' : 'light')}
                                        value={actualTheme === 'dark'}
                                    />
                                </View>
                            </View>

                            {userRole && ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD', 'ADMIN'].includes(userRole) && (
                                <>
                                    <Text style={styles.drawerSectionHeader}>MANAGEMENT</Text>
                                    <View style={styles.drawerList}>
                                        {['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                                            <TouchableOpacity
                                                style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                onPress={() => { setIsDrawerOpen(false); router.push("/manage-leaves"); }}
                                            >
                                                <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                    <MaterialCommunityIcons name="calendar-check" size={20} color="#008751" />
                                                </View>
                                                <Text style={[styles.drawerItemText, { color: '#008751', fontWeight: '600' }]}>Manage Permissions</Text>
                                            </TouchableOpacity>
                                        )}

                                        {isAdmin && (
                                            <>
                                                <TouchableOpacity
                                                    style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                    onPress={() => { setIsDrawerOpen(false); router.push("/manage-departments"); }}
                                                >
                                                    <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                        <MaterialCommunityIcons name="domain" size={20} color={colors.textSecondary} />
                                                    </View>
                                                    <Text style={[styles.drawerItemText, { color: colors.text }]}>Department Control</Text>
                                                </TouchableOpacity>

                                                <TouchableOpacity
                                                    style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                    onPress={() => { setIsDrawerOpen(false); router.push("/manage-branches"); }}
                                                >
                                                    <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                        <MaterialCommunityIcons name="office-building" size={20} color={colors.textSecondary} />
                                                    </View>
                                                    <Text style={[styles.drawerItemText, { color: colors.text }]}>Branch Management</Text>
                                                </TouchableOpacity>
                                            </>
                                        )}
                                    </View>
                                </>
                            )}

                            <Text style={styles.drawerSectionHeader}>SYSTEM</Text>
                            <View style={styles.drawerList}>
                                <TouchableOpacity
                                    style={styles.drawerItem}
                                    onPress={() => { setIsDrawerOpen(false); handleLogout(); }}
                                >
                                    <View style={[styles.drawerIconBox, { backgroundColor: '#fee2e2' }]}>
                                        <Ionicons name="log-out-outline" size={20} color="#dc2626" />
                                    </View>
                                    <Text style={[styles.drawerItemText, { color: '#dc2626' }]}>Logout</Text>
                                </TouchableOpacity>
                            </View>
                        </ScrollView>

                        <View style={[styles.drawerFooter, { borderTopColor: colors.border }]}>
                            <Text style={[styles.footerVersion, { color: colors.textSecondary }]}>URNI Workplace v1.2.0</Text>
                        </View>
                    </View>
                    <TouchableOpacity
                        style={styles.drawerCloseArea}
                        activeOpacity={1}
                        onPress={() => setIsDrawerOpen(false)}
                    />
                </View>
            </Modal >

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={undefined} // Add refresh control if needed
            >

                {/* Attendance Section - For Staff Only */}
                {userRole && ['GENERAL_STAFF', 'ADMIN'].includes(userRole) && (
                    <View style={styles.sectionContainer}>
                        <Text style={styles.sectionHeader}>ATTENDANCE</Text>
                        <View style={[styles.attendanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            {isFetching ? (
                                <View style={{ padding: 20, alignItems: 'center', justifyContent: 'center' }}>
                                    <ActivityIndicator size="small" color={colors.primary} />
                                    <Text style={{ marginTop: 10, color: colors.textSecondary, fontSize: 12 }}>Updating status...</Text>
                                </View>
                            ) : (
                                <>
                                    <View style={styles.attendanceRow}>
                                        <View>
                                            <Text style={[styles.timeDisplay, { color: colors.text }]}>{formatTime(currentTime)}</Text>
                                            <Text style={styles.statusLabel}>
                                                Status: <Text style={isClockedIn ? styles.textGreen : styles.textRed}>
                                                    {isClockedIn ? "Active" : "Inactive"}
                                                </Text>
                                            </Text>
                                        </View>
                                        <TouchableOpacity
                                            style={[
                                                styles.actionButton,
                                                isClockedIn ? (canClockOut() ? styles.btnOutlineRed : styles.btnDisabledRed) : (canClockIn() ? styles.btnSolidGreen : styles.btnDisabledGreen),
                                                actionLoading && styles.btnDisabled,
                                                (isClockedIn && !canClockOut()) && styles.btnDisabled,
                                                (!isClockedIn && !canClockIn()) && styles.btnDisabled
                                            ]}
                                            onPress={handleAttendanceAction}
                                            disabled={actionLoading || (!isClockedIn && !canClockIn()) || (isClockedIn && !canClockOut())}
                                        >
                                            {actionLoading ? (
                                                <ActivityIndicator color={isClockedIn ? "#dc2626" : "#fff"} />
                                            ) : (
                                                <Text style={[
                                                    styles.btnText,
                                                    isClockedIn ? styles.textRed : styles.textWhite
                                                ]}>
                                                    {isClockedIn ? "Clock Out" : "Clock In"}
                                                </Text>
                                            )}
                                        </TouchableOpacity>
                                    </View>

                                    {/* Time Restriction Indicator */}
                                    <View style={styles.timeRestrictionContainer}>
                                        {!isClockedIn && !canClockIn() ? (
                                            <View style={styles.restrictionAlert}>
                                                <Ionicons name="lock-closed-outline" size={14} color="#dc2626" />
                                                <Text style={styles.restrictionText}>
                                                    ⏰ Clock in available from 7:00 AM
                                                </Text>
                                            </View>
                                        ) : isClockedIn && !canClockOut() ? (
                                            <View style={styles.restrictionAlert}>
                                                <Ionicons name="lock-closed-outline" size={14} color="#dc2626" />
                                                <Text style={styles.restrictionText}>
                                                    ⏰ Clock out window closed (ends at 6:00 PM)
                                                </Text>
                                            </View>
                                        ) : null}
                                    </View>

                                    {isClockedIn && clockInTime && (
                                        <View style={styles.clockDetailsSection}>
                                            <View style={styles.clockInfoContainer}>
                                                <Ionicons name="time-outline" size={16} color="#666" />
                                                <Text style={styles.clockInfoText}>
                                                    Started shift at {formatTime(new Date(clockInTime))}
                                                </Text>
                                            </View>

                                            {/* Work Summary Section */}
                                            <View style={[styles.workSummaryContainer, { backgroundColor: colors.successBackground }]}>
                                                <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                                                    <MaterialCommunityIcons name="chart-box-outline" size={18} color={actualTheme === 'dark' ? '#34D399' : '#065f46'} style={{ marginRight: 6 }} />
                                                    <Text style={[styles.workSummaryTitle, { marginBottom: 0, color: actualTheme === 'dark' ? '#34D399' : '#065f46' }]}>Work Summary</Text>
                                                </View>

                                                <View style={styles.summaryRow}>
                                                    <View style={styles.summaryItem}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                            <MaterialCommunityIcons name="clock-time-eight-outline" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                            <Text style={styles.summaryLabel}>Time in Office</Text>
                                                        </View>
                                                        <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                            {clockInTime ? (() => {
                                                                const inTime = new Date(clockInTime);
                                                                const now = new Date();
                                                                const diffMins = Math.floor((now.getTime() - inTime.getTime()) / 60000);
                                                                const hours = Math.floor(diffMins / 60);
                                                                const mins = diffMins % 60;
                                                                return `${hours}h ${mins}m`;
                                                            })() : "N/A"}
                                                        </Text>
                                                    </View>

                                                    <View style={styles.summaryItem}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                            <MaterialCommunityIcons name="checkbox-marked-circle-outline" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                            <Text style={styles.summaryLabel}>Current Status</Text>
                                                        </View>
                                                        <Text style={[styles.summaryValue, styles.textGreen]}>
                                                            Clocked In
                                                        </Text>
                                                    </View>
                                                </View>

                                                <View style={styles.summaryRow}>
                                                    <View style={styles.summaryItem}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                            <MaterialCommunityIcons name="login-variant" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                            <Text style={styles.summaryLabel}>Clock In Time</Text>
                                                        </View>
                                                        <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                            {formatTime(new Date(clockInTime))}
                                                        </Text>
                                                    </View>

                                                    <View style={styles.summaryItem}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                            <MaterialCommunityIcons name="calendar-today" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                            <Text style={styles.summaryLabel}>Today&apos;s Date</Text>
                                                        </View>
                                                        <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                            {currentTime.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                                        </Text>
                                                    </View>
                                                </View>
                                            </View>
                                        </View>
                                    )}

                                    {!isClockedIn && workSummary && (
                                        <View style={[styles.completedSummaryContainer, { backgroundColor: colors.infoBackground }]}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                                                <MaterialCommunityIcons name="check-circle-outline" size={18} color={actualTheme === 'dark' ? '#60a5fa' : '#0c4a6e'} style={{ marginRight: 6 }} />
                                                <Text style={[styles.completedSummaryTitle, { marginBottom: 0, color: actualTheme === 'dark' ? '#60a5fa' : '#0c4a6e' }]}>Last Shift Summary</Text>
                                            </View>

                                            <View style={styles.summaryRow}>
                                                <View style={styles.summaryItem}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                        <MaterialCommunityIcons name="timer-sand" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                        <Text style={styles.summaryLabel}>Hours Worked</Text>
                                                    </View>
                                                    <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                        {workSummary.hoursWorked}h {workSummary.minutesWorked}m
                                                    </Text>
                                                </View>

                                                <View style={styles.summaryItem}>
                                                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                        <MaterialCommunityIcons name="office-building" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                        <Text style={styles.summaryLabel}>Time in Office</Text>
                                                    </View>
                                                    <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                        {workSummary.timeInOffice}
                                                    </Text>
                                                </View>
                                            </View>

                                            {workSummary.clockInTime && workSummary.clockOutTime && (
                                                <View style={styles.summaryRow}>
                                                    <View style={styles.summaryItem}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                            <MaterialCommunityIcons name="login" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                            <Text style={styles.summaryLabel}>Clock In</Text>
                                                        </View>
                                                        <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                            {formatTime(new Date(workSummary.clockInTime))}
                                                        </Text>
                                                    </View>

                                                    <View style={styles.summaryItem}>
                                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                                                            <MaterialCommunityIcons name="logout" size={12} color="#6b7280" style={{ marginRight: 4 }} />
                                                            <Text style={styles.summaryLabel}>Clock Out</Text>
                                                        </View>
                                                        <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                            {formatTime(new Date(workSummary.clockOutTime))}
                                                        </Text>
                                                    </View>
                                                </View>
                                            )}
                                        </View>
                                    )}
                                </>
                            )}
                        </View>
                    </View>
                )}

                {/* Staff Activity Summary - For Managers & CEO */}
                {userRole && ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                    <View style={styles.sectionContainer}>
                        <Text style={styles.sectionHeader}>
                            {userRole === 'CEO' ? "ORGANIZATION ATTENDANCE REPORT" : "STAFF ACTIVITY SUMMARY"}
                        </Text>

                        {loadingStaffData ? (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="large" color="#3b82f6" />
                                <Text style={styles.loadingText}>Loading report...</Text>
                            </View>
                        ) : staffAttendance.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <Text style={styles.emptyText}>No attendance records today</Text>
                            </View>
                        ) : (
                            <>
                                {/* CEO / Super View: Comprehensive List */}
                                <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border, padding: 0 }]}>
                                    <View style={[styles.activityCardHeader, { padding: 15, paddingBottom: 10 }]}>
                                        <Ionicons name="people-outline" size={20} color={colors.primary} />
                                        <Text style={[styles.activityCardTitle, { color: colors.text }]}>Today&apos;s Attendance</Text>
                                        <View style={[styles.badgeMini, { backgroundColor: colors.primary }]}>
                                            <Text style={styles.badgeMiniText}>{staffAttendance.length}</Text>
                                        </View>
                                    </View>

                                    {/* List Items */}
                                    {staffAttendance.map((staff, idx) => {
                                        // Handle formatting
                                        const cin = staff.clockIn ? new Date(staff.clockIn) : null;
                                        const cout = staff.clockOut ? new Date(staff.clockOut) : null;
                                        const isLate = staff.status === 'LATE';

                                        return (
                                            <View key={idx} style={[styles.activityItem, { borderBottomColor: colors.border, paddingHorizontal: 15 }]}>
                                                <View style={styles.staffInfo}>
                                                    <View style={[styles.statusBadgeLate, { backgroundColor: isLate ? '#dc2626' : '#10b981' }]}>
                                                        <Text style={styles.badgeDot}>●</Text>
                                                    </View>
                                                    <View style={styles.staffDetails}>
                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                                            <Text style={[styles.staffName, { color: colors.text }]}>{staff.userName || 'Staff'}</Text>
                                                            <Text style={{ fontSize: 10, color: colors.textSecondary }}>{staff.branch || ''}</Text>
                                                        </View>

                                                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                                                            <Text style={styles.staffTime}>
                                                                In: {cin ? formatTime(cin) : '--:--'}
                                                            </Text>
                                                            {cout && (
                                                                <Text style={styles.staffTime}>
                                                                    Out: {formatTime(cout)}
                                                                </Text>
                                                            )}
                                                            {!cout && (
                                                                <Text style={[styles.staffTime, { color: '#d97706' }]}>Active</Text>
                                                            )}
                                                        </View>

                                                        {isLate && (
                                                            <Text style={styles.lateInfo}>
                                                                Running Late
                                                            </Text>
                                                        )}
                                                    </View>
                                                </View>
                                            </View>
                                        );
                                    })}
                                </View>

                                {/* Stats Summary Implementation */}
                                <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <View style={styles.activityCardHeader}>
                                        <Ionicons name="stats-chart-outline" size={20} color="#3b82f6" />
                                        <Text style={[styles.activityCardTitle, { color: colors.text }]}>Daily Stats</Text>
                                    </View>

                                    <View style={styles.hoursSummary}>
                                        <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                            <Text style={styles.statsLabel}>Total Staff</Text>
                                            <Text style={styles.statsValue}>{staffAttendance.length}</Text>
                                        </View>
                                        <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                            <Text style={styles.statsLabel}>Late</Text>
                                            <Text style={[styles.statsValue, { color: '#dc2626' }]}>
                                                {staffAttendance.filter(s => s.status === 'LATE').length}
                                            </Text>
                                        </View>
                                        <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                            <Text style={styles.statsLabel}>Active</Text>
                                            <Text style={[styles.statsValue, { color: '#059669' }]}>
                                                {staffAttendance.filter(s => !s.clockOut).length}
                                            </Text>
                                        </View>
                                    </View>
                                </View>
                            </>
                        )}
                    </View>
                )}

                {/* Metrics Grid */}
                <View style={styles.sectionContainer}>
                    <Text style={styles.sectionHeader}>PERFORMANCE METRICS</Text>
                    <View style={styles.gridContainer}>
                        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.metricValue, { color: colors.text }]}>{metrics ? metrics.totalDays : '-'}</Text>
                            <Text style={styles.metricLabel}>Days Present</Text>
                            <View style={[styles.indicatorBar, { backgroundColor: '#10b981', width: '80%' }]} />
                        </View>
                        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.metricValue, { color: colors.text }]}>{metrics ? metrics.attendanceRate : '-'}</Text>
                            <Text style={styles.metricLabel}>Punctuality</Text>
                            <View style={[styles.indicatorBar, { backgroundColor: '#3b82f6', width: metrics ? metrics.attendanceRate : '0%' }]} />
                        </View>
                        {!userRole || !['CEO', 'ME_QC'].includes(userRole) && (
                            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>{metrics ? metrics.onLeaveDays : '-'}</Text>
                                <Text style={styles.metricLabel}>Days On Leave</Text>
                                <View style={[styles.indicatorBar, { backgroundColor: '#f59e0b', width: '40%' }]} />
                            </View>
                        )}

                        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.metricValue, { color: colors.text }]}>0</Text>
                            <Text style={styles.metricLabel}>Pending Issues</Text>
                            <View style={[styles.indicatorBar, { backgroundColor: '#ef4444', width: '5%' }]} />
                        </View>
                    </View>
                </View>
                {/* Content Sections continue here... */}

            </ScrollView>
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f4f6f8", // Light gray corporate background
    },
    header: {
        backgroundColor: "#fff",
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: "#e1e4e8",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1f2937",
    },
    headerSubtitle: {
        fontSize: 11,
        color: "#6b7280",
        marginTop: 1,
        fontWeight: "500",
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
    },
    headerTextContainer: {
        marginLeft: 12,
    },
    menuButton: {
        width: 40,
        height: 40,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1,
        borderColor: "#f3f4f6",
    },
    headerRight: {
        flexDirection: "row",
        alignItems: "center",
    },
    miniAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "#008751",
        justifyContent: "center",
        alignItems: "center",
    },
    miniAvatarText: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "600",
    },
    userIdText: {
        fontSize: 10,
        color: "#9ca3af",
        marginTop: 2,
        fontFamily: "monospace",
    },
    userInfo: {
        flexDirection: "row",
        alignItems: "center",
    },
    userTextContainer: {
        alignItems: "flex-end",
        marginRight: 10,
    },
    userName: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1f2937",
    },
    userRole: {
        fontSize: 11,
        color: "#008751",
        fontWeight: "500",
    },
    avatarContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "#008751",
        justifyContent: "center",
        alignItems: "center",
    },
    avatarText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
    scrollContent: {
        padding: 20,
    },
    sectionContainer: {
        marginBottom: 25,
    },
    sectionHeader: {
        fontSize: 12,
        fontWeight: "700",
        color: "#9ca3af",
        marginBottom: 10,
        letterSpacing: 1,
        textTransform: "uppercase",
    },
    attendanceCard: {
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 20,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },
    attendanceRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    timeDisplay: {
        fontSize: 32,
        fontWeight: "700",
        color: "#111",
        fontVariant: ["tabular-nums"],
    },
    statusLabel: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
    actionButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        borderRadius: 6,
        minWidth: 120,
        alignItems: "center",
        justifyContent: "center",
    },
    btnSolidGreen: {
        backgroundColor: "#008751",
    },
    btnOutlineRed: {
        backgroundColor: "transparent",
        borderWidth: 1,
        borderColor: "#dc2626",
    },
    btnDisabledGreen: {
        backgroundColor: "#d1fae5",
        borderWidth: 1,
        borderColor: "#a7f3d0",
    },
    btnDisabledRed: {
        backgroundColor: "#fee2e2",
        borderWidth: 1,
        borderColor: "#fecaca",
    },
    btnDisabled: {
        opacity: 0.6,
    },
    btnText: {
        fontSize: 14,
        fontWeight: "600",
    },
    textWhite: {
        color: "#fff",
    },
    textRed: {
        color: "#dc2626",
    },
    textGreen: {
        color: "#008751",
    },
    timeRestrictionContainer: {
        marginTop: 10,
    },
    restrictionAlert: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fef2f2",
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 6,
        borderLeftWidth: 3,
        borderLeftColor: "#dc2626",
    },
    restrictionText: {
        fontSize: 12,
        color: "#dc2626",
        marginLeft: 8,
        fontWeight: "500",
    },
    clockInfoContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: "#f3f4f6",
    },
    clockInfoText: {
        fontSize: 13,
        color: "#6b7280",
        marginLeft: 6,
    },
    clockDetailsSection: {
        marginTop: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: "#f3f4f6",
    },
    workSummaryContainer: {
        marginTop: 12,
        padding: 12,
        backgroundColor: "#f0fdf4",
        borderRadius: 6,
        borderLeftWidth: 4,
        borderLeftColor: "#10b981",
    },
    workSummaryTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#065f46",
        marginBottom: 10,
    },
    completedSummaryContainer: {
        marginTop: 12,
        padding: 12,
        backgroundColor: "#f0f9ff",
        borderRadius: 6,
        borderLeftWidth: 4,
        borderLeftColor: "#3b82f6",
    },
    completedSummaryTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#0c4a6e",
        marginBottom: 10,
    },
    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 8,
    },
    summaryItem: {
        flex: 1,
        marginRight: 8,
    },
    summaryLabel: {
        fontSize: 11,
        color: "#6b7280",
        marginBottom: 3,
        fontWeight: "500",
    },
    summaryValue: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1f2937",
    },
    gridContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
    },
    metricCard: {
        width: "48%",
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    metricValue: {
        fontSize: 24,
        fontWeight: "700",
        color: "#1f2937",
    },
    metricLabel: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 4,
        marginBottom: 10,
    },
    indicatorBar: {
        height: 4,
        borderRadius: 2,
    },
    listContainer: {
        backgroundColor: "#fff",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        overflow: "hidden",
    },
    listItem: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    listIconBox: {
        width: 32,
        height: 32,
        borderRadius: 6,
        backgroundColor: "#f3f4f6",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    listItemText: {
        flex: 1,
        fontSize: 15,
        color: "#374151",
        fontWeight: "500",
    },
    badgeMini: {
        backgroundColor: "#008751",
        width: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 8,
    },
    badgeMiniText: {
        color: "#fff",
        fontSize: 10,
        fontWeight: "bold",
    },
    // Staff Activity Summary Styles
    loadingContainer: {
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 30,
    },
    loadingText: {
        marginTop: 10,
        color: "#6b7280",
        fontSize: 14,
    },
    emptyContainer: {
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 30,
        backgroundColor: "#f9fafb",
        borderRadius: 8,
    },
    emptyText: {
        color: "#9ca3af",
        fontSize: 14,
    },
    activityCard: {
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    activityCardHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 12,
    },
    activityCardTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1f2937",
        marginLeft: 8,
        flex: 1,
    },
    badgeRed: {
        backgroundColor: "#fee2e2",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#dc2626",
    },
    badgeDot: {
        color: "#fff",
        fontSize: 6,
    },
    activityList: {
        marginTop: 10,
    },
    activityItem: {
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    staffInfo: {
        flexDirection: "row",
        alignItems: "flex-start",
    },
    statusBadgeLate: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#dc2626",
        marginRight: 10,
        marginTop: 2,
    },
    staffDetails: {
        flex: 1,
    },
    staffName: {
        fontSize: 13,
        fontWeight: "600",
        color: "#1f2937",
    },
    staffTime: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    lateInfo: {
        fontSize: 12,
        color: "#dc2626",
        fontWeight: "500",
        marginTop: 4,
    },
    noDataText: {
        fontSize: 13,
        color: "#10b981",
        textAlign: "center",
        paddingVertical: 10,
        fontWeight: "500",
    },
    hoursSummary: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 10,
    },
    statsBox: {
        flex: 1,
        backgroundColor: "#f9fafb",
        paddingVertical: 12,
        paddingHorizontal: 10,
        borderRadius: 6,
        marginHorizontal: 4,
        alignItems: "center",
    },
    statsLabel: {
        fontSize: 11,
        color: "#6b7280",
        marginBottom: 4,
        fontWeight: "500",
    },
    statsValue: {
        fontSize: 16,
        fontWeight: "700",
        color: "#3b82f6",
    },
    // Drawer Styles
    drawerOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        flexDirection: "row",
    },
    drawerCloseArea: {
        flex: 1,
    },
    drawerContent: {
        width: SCREEN_WIDTH * 0.8,
        height: "100%",
        paddingTop: 50,
        shadowColor: "#000",
        shadowOffset: { width: 4, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 10,
    },
    drawerHeader: {
        padding: 24,
        borderBottomWidth: 1,
        alignItems: "center",
        flexDirection: "row",
    },
    largeAvatar: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: "#008751",
        justifyContent: "center",
        alignItems: "center",
    },
    largeAvatarText: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "700",
    },
    drawerUserText: {
        marginLeft: 16,
        flex: 1,
    },
    drawerUserName: {
        fontSize: 18,
        fontWeight: "700",
    },
    drawerUserRole: {
        fontSize: 13,
        color: "#008751",
        fontWeight: "600",
        marginTop: 2,
    },
    drawerUserId: {
        fontSize: 11,
        marginTop: 4,
        fontFamily: "monospace",
    },
    drawerScrollable: {
        padding: 16,
    },
    drawerSectionHeader: {
        fontSize: 11,
        fontWeight: "700",
        color: "#9ca3af",
        marginTop: 20,
        marginBottom: 12,
        marginLeft: 8,
        letterSpacing: 1,
    },
    drawerList: {
        borderRadius: 12,
        overflow: "hidden",
    },
    drawerItem: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderBottomWidth: 1,
    },
    drawerIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    drawerItemText: {
        flex: 1,
        fontSize: 14,
        fontWeight: "500",
    },
    drawerFooter: {
        padding: 20,
        borderTopWidth: 1,
        alignItems: "center",
    },
    footerVersion: {
        fontSize: 10,
        fontWeight: "500",
    },
});
