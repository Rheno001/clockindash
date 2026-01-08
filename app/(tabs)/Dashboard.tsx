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
    Platform,
    Switch,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Location from "expo-location";
import { clockIn, clockOut, getAttendanceStatus, setAuthToken, getStaffAttendance, getCurrentUser } from "@/services/api";
import { getToken, getUserId } from "@/services/auth";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";



interface AttendanceStatus {
    isClockedIn: boolean;
    clockInTime?: string;
    clockOutTime?: string;
}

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
    user_id: string;
    user_name?: string;
    branch_id: string;
    clock_in_time: string;
    clock_out_time?: string;
    status: 'ON_TIME' | 'LATE' | 'ABSENT';
    is_manual_override?: boolean;
    override_reason?: string;
}

export default function DashboardScreen() {
    const router = useRouter();
    const { userRole, logout } = useAuth();
    const { actualTheme, setTheme, colors } = useTheme();
    const [loading, setLoading] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [clockInTime, setClockInTime] = useState<string | null>(null);
    const [userName] = useState("Staff Member");
    const [userId, setUserId] = useState<string | null>(null);
    const [workSummary, setWorkSummary] = useState<WorkSummary | null>(null);

    // Staff attendance data (for CEO/ME_QC)
    const [staffAttendance, setStaffAttendance] = useState<StaffAttendance[]>([]);
    const [userBranchId, setUserBranchId] = useState<string | null>(null);
    const [loadingStaffData, setLoadingStaffData] = useState(false);

    const fetchData = async () => {
        if (loading) return;

        try {
            setLoading(true);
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
                    const fetchedBId = userRes?.data?.branch_id || userRes?.branch_id;
                    if (fetchedBId) {
                        bId = fetchedBId;
                        setUserBranchId(fetchedBId);
                    }
                } catch (e) { console.log("User fetch failed"); }
            }

            // 2. Load Attendance Status
            try {
                const { data } = await getAttendanceStatus() as { data: AttendanceStatus };
                if (data?.isClockedIn) {
                    setIsClockedIn(true);
                    setClockInTime(data?.clockInTime || null);
                }
            } catch (e) { console.log("Status fetch failed"); }

            // 3. Load Staff Attendance (if manager)
            const managerRoles = ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'];
            if (userRole && managerRoles.includes(userRole)) {
                try {
                    setLoadingStaffData(true);
                    const response = await getStaffAttendance(bId || undefined) as any;
                    const attendanceList = Array.isArray(response?.data) ? response.data : (response?.data?.data || []);
                    setStaffAttendance(attendanceList);
                } catch (e) {
                    setStaffAttendance([]);
                } finally {
                    setLoadingStaffData(false);
                }
            }
        } catch (error) {
            console.error("Dashboard load error:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        fetchData();
    }, [userRole]); // Only re-fetch if role changes or on mount


    const getLocation = async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission Required', 'Location access is mandatory for attendance verification.');
                return null;
            }
            return await Location.getCurrentPositionAsync({});
        } catch (error) {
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

        const minutesUntil7AM = (7 - currentHour - 1) * 60 + (60 - currentMinute);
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

        setLoading(true);
        try {
            const location = await getLocation();
            if (!location) {
                setLoading(false);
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
            setLoading(false);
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

    const formatWorkSummary = (summary: WorkSummary): string => {
        let summaryText = `⏱️ Work Summary:\n`;
        summaryText += `  • Hours Worked: ${summary.hoursWorked}h ${summary.minutesWorked}m\n`;
        summaryText += `  • Time in Office: ${summary.timeInOffice}`;
        if (summary.breakTime && summary.breakTime > 0) {
            summaryText += `\n  • Break Time: ${summary.breakTime}m`;
        }
        return summaryText;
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

    const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <StatusBar barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"} backgroundColor={colors.background} />

            {/* Formal Header */}
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <View>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Dashboard</Text>
                    <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>{formatDate(currentTime)}</Text>
                    {userId && (
                        <Text style={[styles.userIdText, { color: colors.textSecondary }]}>ID: {userId}</Text>
                    )}
                </View>
                <TouchableOpacity style={styles.userInfo} onPress={handleLogout} activeOpacity={0.7}>
                    <View style={styles.userTextContainer}>
                        <Text style={[styles.userName, { color: colors.text }]}>{userName}</Text>
                        <Text style={styles.userRole}>{userRole === 'DEPARTMENT_HEAD' ? 'Dept Head' : userRole || "Employee"}</Text>
                    </View>
                    <View style={styles.avatarContainer}>
                        <Text style={styles.avatarText}>{userName.charAt(0)}</Text>
                    </View>
                </TouchableOpacity>
            </View>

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
                                        loading && styles.btnDisabled,
                                        (isClockedIn && !canClockOut()) && styles.btnDisabled,
                                        (!isClockedIn && !canClockIn()) && styles.btnDisabled
                                    ]}
                                    onPress={handleAttendanceAction}
                                    disabled={loading || (!isClockedIn && !canClockIn()) || (isClockedIn && !canClockOut())}
                                >
                                    {loading ? (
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
                                        <Text style={[styles.workSummaryTitle, { color: actualTheme === 'dark' ? '#34D399' : '#065f46' }]}>📊 Work Summary</Text>

                                        <View style={styles.summaryRow}>
                                            <View style={styles.summaryItem}>
                                                <Text style={styles.summaryLabel}>⏱️ Time in Office</Text>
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
                                                <Text style={styles.summaryLabel}>🏢 Current Status</Text>
                                                <Text style={[styles.summaryValue, styles.textGreen]}>
                                                    Clocked In
                                                </Text>
                                            </View>
                                        </View>

                                        <View style={styles.summaryRow}>
                                            <View style={styles.summaryItem}>
                                                <Text style={styles.summaryLabel}>🕐 Clock In Time</Text>
                                                <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                    {formatTime(new Date(clockInTime))}
                                                </Text>
                                            </View>

                                            <View style={styles.summaryItem}>
                                                <Text style={styles.summaryLabel}>📅 Today&apos;s Date</Text>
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
                                    <Text style={[styles.completedSummaryTitle, { color: actualTheme === 'dark' ? '#60a5fa' : '#0c4a6e' }]}>✅ Last Shift Summary</Text>

                                    <View style={styles.summaryRow}>
                                        <View style={styles.summaryItem}>
                                            <Text style={styles.summaryLabel}>⏱️ Hours Worked</Text>
                                            <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                {workSummary.hoursWorked}h {workSummary.minutesWorked}m
                                            </Text>
                                        </View>

                                        <View style={styles.summaryItem}>
                                            <Text style={styles.summaryLabel}>🏢 Time in Office</Text>
                                            <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                {workSummary.timeInOffice}
                                            </Text>
                                        </View>
                                    </View>

                                    {workSummary.clockInTime && workSummary.clockOutTime && (
                                        <View style={styles.summaryRow}>
                                            <View style={styles.summaryItem}>
                                                <Text style={styles.summaryLabel}>🕐 Clock In</Text>
                                                <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                    {formatTime(new Date(workSummary.clockInTime))}
                                                </Text>
                                            </View>

                                            <View style={styles.summaryItem}>
                                                <Text style={styles.summaryLabel}>🕔 Clock Out</Text>
                                                <Text style={[styles.summaryValue, { color: colors.text }]}>
                                                    {formatTime(new Date(workSummary.clockOutTime))}
                                                </Text>
                                            </View>
                                        </View>
                                    )}
                                </View>
                            )}
                        </View>
                    </View>
                )}

                {/* Staff Activity Summary - For Managers Only */}
                {userRole && ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                    <View style={styles.sectionContainer}>
                        <Text style={styles.sectionHeader}>STAFF ACTIVITY SUMMARY</Text>

                        {loadingStaffData ? (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="large" color="#3b82f6" />
                                <Text style={styles.loadingText}>Loading staff attendance...</Text>
                            </View>
                        ) : staffAttendance.length === 0 ? (
                            <View style={styles.emptyContainer}>
                                <Text style={styles.emptyText}>No attendance records today</Text>
                            </View>
                        ) : (
                            <>
                                {/* Late Arrivals Card */}
                                <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <View style={styles.activityCardHeader}>
                                        <Ionicons name="alert-circle-outline" size={20} color="#dc2626" />
                                        <Text style={[styles.activityCardTitle, { color: colors.text }]}>Late Arrivals</Text>
                                        <View style={styles.badgeRed}>
                                            <Text style={styles.badgeText}>
                                                {staffAttendance.filter(s => s.status === 'LATE').length}
                                            </Text>
                                        </View>
                                    </View>

                                    {staffAttendance.filter(s => s.status === 'LATE').length > 0 ? (
                                        <View style={styles.activityList}>
                                            {staffAttendance.filter(s => s.status === 'LATE').map((staff, idx) => {
                                                const clockInDate = new Date(staff.clock_in_time);
                                                const lateBy = clockInDate.getHours() === 7
                                                    ? (clockInDate.getMinutes())
                                                    : ((clockInDate.getHours() - 7) * 60 + clockInDate.getMinutes());

                                                return (
                                                    <View key={idx} style={styles.activityItem}>
                                                        <View style={styles.staffInfo}>
                                                            <View style={styles.statusBadgeLate}>
                                                                <Text style={styles.badgeDot}>●</Text>
                                                            </View>
                                                            <View style={styles.staffDetails}>
                                                                <Text style={[styles.staffName, { color: colors.text }]}>{staff.user_name || 'Staff Member'}</Text>
                                                                <Text style={styles.staffTime}>
                                                                    Clocked in at {formatTime(clockInDate)}
                                                                </Text>
                                                                <Text style={styles.lateInfo}>
                                                                    ⏰ Late by {lateBy} minutes
                                                                </Text>
                                                            </View>
                                                        </View>
                                                    </View>
                                                );
                                            })}
                                        </View>
                                    ) : (
                                        <Text style={styles.noDataText}>No late arrivals today ✓</Text>
                                    )}
                                </View>

                                {/* Hours Summary Card */}
                                <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <View style={styles.activityCardHeader}>
                                        <Ionicons name="time-outline" size={20} color="#3b82f6" />
                                        <Text style={[styles.activityCardTitle, { color: colors.text }]}>Hours In Office</Text>
                                    </View>

                                    <View style={styles.hoursSummary}>
                                        <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                            <Text style={styles.statsLabel}>Average Hours</Text>
                                            <Text style={styles.statsValue}>
                                                {staffAttendance.length > 0 ? (
                                                    (() => {
                                                        const totalHours = staffAttendance.reduce((sum, staff) => {
                                                            if (staff.clock_out_time) {
                                                                const clockIn = new Date(staff.clock_in_time);
                                                                const clockOut = new Date(staff.clock_out_time);
                                                                const diff = (clockOut.getTime() - clockIn.getTime()) / (1000 * 60 * 60);
                                                                return sum + diff;
                                                            }
                                                            return sum;
                                                        }, 0);
                                                        const avgHours = (totalHours / staffAttendance.filter(s => s.clock_out_time).length).toFixed(1);
                                                        return `${avgHours}h`;
                                                    })()
                                                ) : '0h'}
                                            </Text>
                                        </View>

                                        <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                            <Text style={styles.statsLabel}>Currently In</Text>
                                            <Text style={styles.statsValue}>
                                                {staffAttendance.filter(s => !s.clock_out_time).length} staff
                                            </Text>
                                        </View>

                                        <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                            <Text style={styles.statsLabel}>Clocked Out</Text>
                                            <Text style={styles.statsValue}>
                                                {staffAttendance.filter(s => s.clock_out_time).length} staff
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
                            <Text style={[styles.metricValue, { color: colors.text }]}>22</Text>
                            <Text style={styles.metricLabel}>Days Present</Text>
                            <View style={[styles.indicatorBar, { backgroundColor: '#10b981', width: '80%' }]} />
                        </View>
                        <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Text style={[styles.metricValue, { color: colors.text }]}>98%</Text>
                            <Text style={styles.metricLabel}>Punctuality</Text>
                            <View style={[styles.indicatorBar, { backgroundColor: '#3b82f6', width: '98%' }]} />
                        </View>
                        {!userRole || !['CEO', 'ME_QC'].includes(userRole) && (
                            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>12</Text>
                                <Text style={styles.metricLabel}>Leave Balance</Text>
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
                <View style={styles.sectionContainer}>
                    <Text style={styles.sectionHeader}>QUICK ACCESS</Text>
                    <View style={[styles.listContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        {/* Hide Ticket Management for GENERAL_STAFF */}
                        {userRole && ['CEO', 'ME_QC', 'ADMIN', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                            <TouchableOpacity
                                style={[styles.listItem, { borderBottomColor: colors.border }]}
                                onPress={() => router.push("/manage-tickets")}
                            >
                                <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                    <MaterialCommunityIcons name="ticket-confirmation-outline" size={22} color={colors.textSecondary} />
                                </View>
                                <Text style={[styles.listItemText, { color: colors.text }]}>Ticket Management</Text>
                                <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                            </TouchableOpacity>
                        )}

                        {/* Attendance Management - CEO and ME_QC Only */}
                        {userRole && ['CEO', 'ME_QC'].includes(userRole) && (
                            <TouchableOpacity
                                style={[styles.listItem, { borderBottomColor: colors.border }]}
                                onPress={() => router.push("/manage-attendance")}
                            >
                                <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                    <MaterialCommunityIcons name="clock-check-outline" size={22} color={colors.textSecondary} />
                                </View>
                                <Text style={[styles.listItemText, { color: colors.text }]}>Attendance Management</Text>
                                <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                            </TouchableOpacity>
                        )}

                        <TouchableOpacity
                            style={[styles.listItem, { borderBottomColor: colors.border }]}
                            onPress={() => router.push("/manage-messages")}
                        >
                            <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                <MaterialCommunityIcons name="message-text-outline" size={22} color={colors.textSecondary} />
                            </View>
                            <Text style={[styles.listItemText, { color: colors.text }]}>Messages</Text>
                            <View style={styles.badgeMini}>
                                <Text style={styles.badgeMiniText}>1</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                        </TouchableOpacity>

                        {!userRole || !['CEO', 'ME_QC'].includes(userRole) && (
                            <TouchableOpacity
                                style={[styles.listItem, { borderBottomColor: colors.border }]}
                                onPress={() => router.push("/leave-request")}
                            >
                                <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                    <MaterialCommunityIcons name="calendar-clock" size={22} color={colors.textSecondary} />
                                </View>
                                <Text style={[styles.listItemText, { color: colors.text }]}>Leave Request</Text>
                                <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                            </TouchableOpacity>
                        )}

                        <TouchableOpacity style={[styles.listItem, { borderBottomColor: colors.border }]}>
                            <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                <MaterialCommunityIcons name="file-document-outline" size={22} color={colors.textSecondary} />
                            </View>
                            <Text style={[styles.listItemText, { color: colors.text }]}>My Reports</Text>
                            <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                        </TouchableOpacity>

                        {/* Theme Toggle in Quick Access */}
                        <View style={[styles.listItem, { borderBottomColor: colors.border }]}>
                            <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f0f0f0' }]}>
                                <Ionicons name={actualTheme === 'dark' ? "moon" : "sunny"} size={22} color={actualTheme === 'dark' ? "#fff" : "#ff9500"} />
                            </View>
                            <Text style={[styles.listItemText, { color: colors.text }]}>Dark Mode</Text>
                            <Switch
                                trackColor={{ false: "#767577", true: "#008751" }}
                                thumbColor={"#f4f3f4"}
                                ios_backgroundColor="#3e3e3e"
                                onValueChange={(val) => setTheme(val ? 'dark' : 'light')}
                                value={actualTheme === 'dark'}
                            />
                        </View>

                        {/* Management Tools - Only for CEO, ME_QC, HOD */}
                        {userRole && ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                            <>
                                <TouchableOpacity
                                    style={[styles.listItem, { borderBottomColor: colors.border }]}
                                    onPress={() => router.push("/manage-tickets")}
                                >
                                    <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="ticket-account" size={22} color={colors.textSecondary} />
                                    </View>
                                    <Text style={[styles.listItemText, { color: colors.text }]}>Issue Ticket to Staff</Text>
                                    <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.listItem, { borderBottomColor: colors.border }]}
                                    onPress={() => router.push("/manage-leaves")}
                                >
                                    <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="calendar-check" size={22} color="#008751" />
                                    </View>
                                    <Text style={[styles.listItemText, { color: '#008751', fontWeight: '600' }]}>Leave Management</Text>
                                    <Ionicons name="chevron-forward" size={20} color="#008751" />
                                </TouchableOpacity>
                            </>
                        )}

                        {isAdmin && (
                            <>
                                <TouchableOpacity
                                    style={[styles.listItem, { borderBottomColor: colors.border }]}
                                    onPress={() => router.push("/manage-departments")}
                                >
                                    <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="domain" size={22} color={colors.textSecondary} />
                                    </View>
                                    <Text style={[styles.listItemText, { color: colors.text }]}>Department Control</Text>
                                    <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.listItem, { borderBottomColor: colors.border }]}
                                    onPress={() => router.push("/create-branch")}
                                >
                                    <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="office-building-plus" size={22} color={colors.textSecondary} />
                                    </View>
                                    <Text style={[styles.listItemText, { color: colors.text }]}>Branch Management</Text>
                                    <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={[styles.listItem, { borderBottomColor: colors.border }]}
                                    onPress={() => router.push("/manage-branches")}
                                >
                                    <View style={[styles.listIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                        <MaterialCommunityIcons name="office-building" size={22} color={colors.textSecondary} />
                                    </View>
                                    <Text style={[styles.listItemText, { color: colors.text }]}>View All Branches</Text>
                                    <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                                </TouchableOpacity>
                            </>
                        )}

                        <TouchableOpacity
                            style={[styles.listItem, { borderBottomWidth: 0, paddingBottom: 50 }]}
                            onPress={handleLogout}
                        >
                            <View style={[styles.listIconBox, { backgroundColor: '#fee2e2' }]}>
                                <Ionicons name="log-out-outline" size={22} color="#dc2626" />
                            </View>
                            <Text style={[styles.listItemText, { color: '#dc2626' }]}>Logout</Text>
                            <Ionicons name="chevron-forward" size={20} color="#dc2626" />
                        </TouchableOpacity>
                    </View>
                </View>

            </ScrollView>
        </SafeAreaView>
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
        fontSize: 20,
        fontWeight: "700",
        color: "#1f2937",
        letterSpacing: 0.5,
    },
    headerSubtitle: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
        textTransform: "uppercase",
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
});
