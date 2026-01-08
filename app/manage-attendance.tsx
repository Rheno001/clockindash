import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
    SafeAreaView,
    Platform,
    Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { getAttendanceStatuses, getStaffAttendance, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

interface AttendanceRecord {
    id: string;
    user_id: string;
    clock_in: string;
    clock_out?: string;
    status: string;
    created_at: string;
    user?: {
        id: string;
        name: string;
        email: string;
        role: string;
        branch?: {
            name: string;
        };
    };
}

interface AttendanceStats {
    totalPresent: number;
    totalAbsent: number;
    totalLate: number;
    totalEarly: number;
    records: AttendanceRecord[];
}

export default function ManageAttendanceScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [attendanceData, setAttendanceData] = useState<AttendanceRecord[]>([]);
    const [selectedPeriod, setSelectedPeriod] = useState<'day' | 'week' | 'month'>('day');
    const [stats, setStats] = useState<AttendanceStats>({
        totalPresent: 0,
        totalAbsent: 0,
        totalLate: 0,
        totalEarly: 0,
        records: []
    });

    const ATTENDANCE_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjMwYmJkNDg5LTI1OTMtNDFkZS1iMmZmLTFlMDMxOWY2YWM4NyIsImlhdCI6MTc2MzYzNzYwNSwiZXhwIjoxNzY2MjI5NjA1fQ.6z2AeRgzOySTeoH9VLWhbT6dIW6v172OLxnMLHTEzXY";

    useEffect(() => {
        const allowedRoles = ['CEO', 'ME_QC'];
        if (userRole && !allowedRoles.includes(userRole)) {
            Alert.alert("Access Denied", "Only CEO and ME_QC can access attendance management.");
            router.back();
            return;
        }
        fetchAttendanceData();
    }, [userRole, selectedPeriod]);

    const fetchAttendanceData = async () => {
        try {
            setLoading(true);

            // Use the provided attendance token
            const sessionToken = await getToken();
            const token = sessionToken || ATTENDANCE_TOKEN;
            setAuthToken(token);

            console.log(`Fetching attendance data for period: ${selectedPeriod}`);

            // Fetch attendance statuses using the correct endpoint
            const response = await getAttendanceStatuses() as any;
            console.log("Attendance response:", response);

            // Try multiple response structures
            let data = response.data?.data || response.data || response || [];

            // If data is an object with records/attendance property, extract it
            if (data && typeof data === 'object' && !Array.isArray(data)) {
                data = data.records || data.attendance || data.data || [];
            }

            setAttendanceData(Array.isArray(data) ? data : []);

            // Calculate statistics
            calculateStats(Array.isArray(data) ? data : []);

        } catch (error: any) {
            console.error("Failed to fetch attendance data:", error);
            console.error("Error details:", error.response?.data);

            // If 404, try alternative endpoint
            if (error.response?.status === 404) {
                try {
                    console.log("Trying staff attendance endpoint as fallback...");
                    const fallbackResponse = await getStaffAttendance() as any;
                    const fallbackData = fallbackResponse.data?.data || fallbackResponse.data || [];
                    setAttendanceData(Array.isArray(fallbackData) ? fallbackData : []);
                    calculateStats(Array.isArray(fallbackData) ? fallbackData : []);
                } catch (fallbackError) {
                    console.error("Fallback also failed:", fallbackError);
                    Alert.alert("Error", "The attendance endpoint is not available. Please contact support.");
                }
            } else {
                Alert.alert("Error", "Failed to load attendance data. Please try again.");
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const calculateStats = (records: AttendanceRecord[]) => {
        const now = new Date();
        let filteredRecords = records;

        // Filter by period
        if (selectedPeriod === 'day') {
            filteredRecords = records.filter(r => {
                const recordDate = new Date(r.created_at);
                return recordDate.toDateString() === now.toDateString();
            });
        } else if (selectedPeriod === 'week') {
            const weekAgo = new Date(now);
            weekAgo.setDate(now.getDate() - 7);
            filteredRecords = records.filter(r => new Date(r.created_at) >= weekAgo);
        } else if (selectedPeriod === 'month') {
            const monthAgo = new Date(now);
            monthAgo.setMonth(now.getMonth() - 1);
            filteredRecords = records.filter(r => new Date(r.created_at) >= monthAgo);
        }

        // Calculate statistics
        const totalPresent = filteredRecords.filter(r => r.status?.toLowerCase() === 'present' || r.clock_in).length;
        const totalAbsent = filteredRecords.filter(r => r.status?.toLowerCase() === 'absent').length;
        const totalLate = filteredRecords.filter(r => r.status?.toLowerCase() === 'late').length;
        const totalEarly = filteredRecords.filter(r => r.status?.toLowerCase() === 'early').length;

        setStats({
            totalPresent,
            totalAbsent,
            totalLate,
            totalEarly,
            records: filteredRecords
        });
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchAttendanceData();
    };

    const formatTime = (timestamp?: string) => {
        if (!timestamp) return 'N/A';
        const date = new Date(timestamp);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (timestamp: string) => {
        const date = new Date(timestamp);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    const getStatusColor = (status?: string) => {
        switch (status?.toLowerCase()) {
            case 'present': return '#10b981';
            case 'absent': return '#ef4444';
            case 'late': return '#f59e0b';
            case 'early': return '#3b82f6';
            default: return colors.textSecondary;
        }
    };

    const getStatusIcon = (status?: string) => {
        switch (status?.toLowerCase()) {
            case 'present': return 'checkmark-circle';
            case 'absent': return 'close-circle';
            case 'late': return 'time';
            case 'early': return 'exit';
            default: return 'help-circle';
        }
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Attendance Management</Text>
                    <View style={{ width: 24 }} />
                </View>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading attendance data...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Attendance Management</Text>
                <TouchableOpacity onPress={handleRefresh}>
                    <Ionicons name="refresh" size={24} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} tintColor={colors.primary} />
                }
            >
                {/* Period Selector */}
                <View style={styles.periodSelector}>
                    {['day', 'week', 'month'].map((period) => (
                        <TouchableOpacity
                            key={period}
                            style={[
                                styles.periodButton,
                                { backgroundColor: colors.card, borderColor: colors.border },
                                selectedPeriod === period && { backgroundColor: colors.primary, borderColor: colors.primary }
                            ]}
                            onPress={() => setSelectedPeriod(period as 'day' | 'week' | 'month')}
                        >
                            <Text style={[
                                styles.periodButtonText,
                                { color: colors.textSecondary },
                                selectedPeriod === period && { color: '#fff' }
                            ]}>
                                {period.charAt(0).toUpperCase() + period.slice(1)}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Statistics Cards */}
                <View style={styles.statsGrid}>
                    <View style={[styles.statCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#e6f9f0' }]}>
                            <Ionicons name="checkmark-circle" size={28} color="#10b981" />
                        </View>
                        <Text style={[styles.statValue, { color: '#10b981' }]}>{stats.totalPresent}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Present</Text>
                    </View>

                    <View style={[styles.statCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#fee2e2' }]}>
                            <Ionicons name="close-circle" size={28} color="#ef4444" />
                        </View>
                        <Text style={[styles.statValue, { color: '#ef4444' }]}>{stats.totalAbsent}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Absent</Text>
                    </View>

                    <View style={[styles.statCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#fef3c7' }]}>
                            <Ionicons name="time" size={28} color="#f59e0b" />
                        </View>
                        <Text style={[styles.statValue, { color: '#f59e0b' }]}>{stats.totalLate}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Late</Text>
                    </View>

                    <View style={[styles.statCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#dbeafe' }]}>
                            <Ionicons name="exit" size={28} color="#3b82f6" />
                        </View>
                        <Text style={[styles.statValue, { color: '#3b82f6' }]}>{stats.totalEarly}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Early Exit</Text>
                    </View>
                </View>

                {/* Attendance Records */}
                <View style={styles.recordsSection}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                        Attendance Records ({stats.records.length})
                    </Text>

                    {stats.records.length > 0 ? (
                        stats.records.map((record, index) => (
                            <View key={record.id || index} style={[styles.recordCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                                <View style={styles.recordHeader}>
                                    <View style={styles.userInfo}>
                                        <View style={[styles.userAvatar, { backgroundColor: colors.primaryBackground }]}>
                                            <Text style={[styles.userAvatarText, { color: colors.primary }]}>
                                                {record.user?.name?.charAt(0).toUpperCase() || 'U'}
                                            </Text>
                                        </View>
                                        <View>
                                            <Text style={[styles.userName, { color: colors.text }]}>
                                                {record.user?.name || 'Unknown User'}
                                            </Text>
                                            <Text style={[styles.userRole, { color: colors.textSecondary }]}>
                                                {record.user?.role || 'Staff'} {record.user?.branch && `• ${record.user.branch.name}`}
                                            </Text>
                                        </View>
                                    </View>
                                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(record.status) + '20' }]}>
                                        <Ionicons name={getStatusIcon(record.status) as any} size={14} color={getStatusColor(record.status)} />
                                        <Text style={[styles.statusText, { color: getStatusColor(record.status) }]}>
                                            {record.status || 'N/A'}
                                        </Text>
                                    </View>
                                </View>

                                <View style={[styles.recordBody, { backgroundColor: colors.background }]}>
                                    <View style={styles.timeRow}>
                                        <View style={styles.timeItem}>
                                            <Ionicons name="log-in" size={16} color={colors.primary} />
                                            <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>Clock In</Text>
                                            <Text style={[styles.timeValue, { color: colors.text }]}>{formatTime(record.clock_in)}</Text>
                                        </View>
                                        <View style={[styles.timeDivider, { backgroundColor: colors.border }]} />
                                        <View style={styles.timeItem}>
                                            <Ionicons name="log-out" size={16} color={colors.error} />
                                            <Text style={[styles.timeLabel, { color: colors.textSecondary }]}>Clock Out</Text>
                                            <Text style={[styles.timeValue, { color: colors.text }]}>{formatTime(record.clock_out)}</Text>
                                        </View>
                                    </View>
                                    <Text style={[styles.recordDate, { color: colors.textSecondary }]}>
                                        {formatDate(record.created_at)}
                                    </Text>
                                </View>
                            </View>
                        ))
                    ) : (
                        <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <MaterialCommunityIcons name="clock-outline" size={64} color={colors.icon} />
                            <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>No attendance records</Text>
                            <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
                                No attendance data for the selected period
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
        paddingTop: Platform.OS === 'android' ? 40 : 15,
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 10,
        fontSize: 16,
    },
    scrollContent: {
        padding: 20,
    },
    periodSelector: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 20,
    },
    periodButton: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 2,
    },
    periodButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 25,
    },
    statCard: {
        width: '48%',
        padding: 16,
        borderRadius: 16,
        alignItems: 'center',
        elevation: 3,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    statIcon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 10,
    },
    statValue: {
        fontSize: 28,
        fontWeight: '800',
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 13,
        fontWeight: '600',
    },
    recordsSection: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 15,
    },
    recordCard: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        elevation: 2,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    recordHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    userInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    userAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    userAvatarText: {
        fontSize: 18,
        fontWeight: '700',
    },
    userName: {
        fontSize: 16,
        fontWeight: '700',
    },
    userRole: {
        fontSize: 12,
        marginTop: 2,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        gap: 4,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '800',
        textTransform: 'uppercase',
    },
    recordBody: {
        borderRadius: 12,
        padding: 12,
    },
    timeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    timeItem: {
        flex: 1,
        alignItems: 'center',
    },
    timeDivider: {
        width: 1,
        height: 40,
    },
    timeLabel: {
        fontSize: 11,
        marginTop: 4,
        marginBottom: 2,
    },
    timeValue: {
        fontSize: 16,
        fontWeight: '700',
    },
    recordDate: {
        fontSize: 12,
        textAlign: 'center',
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        borderRadius: 16,
        borderWidth: 1,
        borderStyle: 'dashed',
    },
    emptyStateText: {
        fontSize: 18,
        fontWeight: '600',
        marginTop: 15,
    },
    emptyStateSubtext: {
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
    },
});
