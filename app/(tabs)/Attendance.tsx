import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { getMyAttendanceMetrics, setAuthToken } from "@/services/api";
import { getToken } from "@/services/auth";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface AttendanceMetrics {
    summary: {
        totalDays: number;
        period: string;
        totalHours: string;
        averageHoursPerDay: string;
        presentDays: number;
        lateDays: number;
        onLeaveDays: number;
        earlyExitDays: number;
        attendanceRate: string;
    };
    branchBreakdown: Array<{
        branchId: string;
        branchName: string;
        daysAttended: number;
        totalHours: string;
    }>;
    recentAttendance: Array<{
        id: string;
        date: string;
        clockIn: string;
        clockOut?: string;
        hoursWorked?: string | number;
        status: string;
        branch: {
            id: string;
            name: string;
            address?: string;
        } | null;
    }>;
}

export default function AttendanceScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { actualTheme, colors } = useTheme();
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [metrics, setMetrics] = useState<AttendanceMetrics | null>(null);
    const [selectedPeriod, setSelectedPeriod] = useState<'30' | '7' | '90'>('30');

    useEffect(() => {
        if (userRole === 'CEO') {
            router.replace('/Dashboard');
            return;
        }
        loadMetrics();
    }, [selectedPeriod, userRole]);

    const loadMetrics = async () => {
        try {
            setLoading(true);
            const token = await getToken();
            if (!token) {
                return;
            }
            setAuthToken(token);

            const response = await getMyAttendanceMetrics({ period: selectedPeriod }) as any;
            const data = response?.data?.data || response?.data;

            if (data) {
                setMetrics(data);
            }
        } catch (error: any) {
            console.error("Failed to load attendance metrics:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        loadMetrics();
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const formatTime = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });
    };

    const getStatusColor = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'EARLY':
            case 'ON_TIME':
                return '#10b981';
            case 'LATE':
                return '#f59e0b';
            case 'EARLY_EXIT':
                return '#ef4444';
            case 'ON_LEAVE':
                return '#6366f1';
            default:
                return colors.textSecondary;
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'EARLY':
            case 'ON_TIME':
                return 'checkmark-circle';
            case 'LATE':
                return 'time-outline';
            case 'EARLY_EXIT':
                return 'arrow-down-circle';
            case 'ON_LEAVE':
                return 'calendar-outline';
            default:
                return 'help-circle-outline';
        }
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
                <StatusBar barStyle={actualTheme === 'dark' ? 'light-content' : 'dark-content'} backgroundColor={colors.background} />
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>My Attendance</Text>
                </View>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading metrics...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />

            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>My Attendance</Text>
                <View style={styles.periodSelector}>
                    {(['7', '30', '90'] as const).map((period) => (
                        <TouchableOpacity
                            key={period}
                            style={[
                                styles.periodButton,
                                selectedPeriod === period && { backgroundColor: colors.primary },
                            ]}
                            onPress={() => setSelectedPeriod(period)}
                        >
                            <Text
                                style={[
                                    styles.periodButtonText,
                                    { color: selectedPeriod === period ? '#fff' : colors.textSecondary },
                                ]}
                            >
                                {period}D
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
            >
                {metrics && (
                    <>
                        {/* Summary Cards */}
                        <View style={styles.summaryGrid}>
                            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Ionicons name="calendar" size={24} color={colors.primary} />
                                <Text style={[styles.summaryValue, { color: colors.text }]}>{metrics.summary.totalDays}</Text>
                                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Days Worked</Text>
                            </View>
                            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Ionicons name="time" size={24} color={colors.primary} />
                                <Text style={[styles.summaryValue, { color: colors.text }]}>{metrics.summary.totalHours}h</Text>
                                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Hours</Text>
                            </View>
                            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Ionicons name="trending-up" size={24} color={colors.primary} />
                                <Text style={[styles.summaryValue, { color: colors.text }]}>{metrics.summary.averageHoursPerDay}h</Text>
                                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Avg/Day</Text>
                            </View>
                            <View style={[styles.summaryCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Ionicons name="checkmark-circle" size={24} color="#10b981" />
                                <Text style={[styles.summaryValue, { color: colors.text }]}>{metrics.summary.attendanceRate}</Text>
                                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Rate</Text>
                            </View>
                        </View>

                        {/* Status Breakdown */}
                        <View style={styles.section}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>Status Breakdown</Text>
                            <View style={[styles.statusCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.statusRow}>
                                    <View style={styles.statusItem}>
                                        <View style={[styles.statusIndicator, { backgroundColor: '#10b981' }]} />
                                        <Text style={[styles.statusLabel, { color: colors.text }]}>Early</Text>
                                        <Text style={[styles.statusValue, { color: colors.text }]}>{metrics.summary.presentDays}</Text>
                                    </View>
                                    <View style={styles.statusItem}>
                                        <View style={[styles.statusIndicator, { backgroundColor: '#f59e0b' }]} />
                                        <Text style={[styles.statusLabel, { color: colors.text }]}>Late</Text>
                                        <Text style={[styles.statusValue, { color: colors.text }]}>{metrics.summary.lateDays}</Text>
                                    </View>
                                    <View style={styles.statusItem}>
                                        <View style={[styles.statusIndicator, { backgroundColor: '#6366f1' }]} />
                                        <Text style={[styles.statusLabel, { color: colors.text }]}>On Leave</Text>
                                        <Text style={[styles.statusValue, { color: colors.text }]}>{metrics.summary.onLeaveDays}</Text>
                                    </View>
                                    <View style={styles.statusItem}>
                                        <View style={[styles.statusIndicator, { backgroundColor: '#ef4444' }]} />
                                        <Text style={[styles.statusLabel, { color: colors.text }]}>Early Exit</Text>
                                        <Text style={[styles.statusValue, { color: colors.text }]}>{metrics.summary.earlyExitDays}</Text>
                                    </View>
                                </View>
                            </View>
                        </View>

                        {/* Branch Breakdown */}
                        {metrics.branchBreakdown && metrics.branchBreakdown.length > 0 && (
                            <View style={styles.section}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>Branch Performance</Text>
                                {metrics.branchBreakdown.map((branch) => (
                                    <View key={branch.branchId} style={[styles.branchCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <View style={styles.branchHeader}>
                                            <Ionicons name="business" size={20} color={colors.primary} />
                                            <Text style={[styles.branchName, { color: colors.text }]}>{branch.branchName}</Text>
                                        </View>
                                        <View style={styles.branchStats}>
                                            <View style={styles.branchStatItem}>
                                                <Text style={[styles.branchStatValue, { color: colors.text }]}>{branch.daysAttended}</Text>
                                                <Text style={[styles.branchStatLabel, { color: colors.textSecondary }]}>Days</Text>
                                            </View>
                                            <View style={styles.branchStatItem}>
                                                <Text style={[styles.branchStatValue, { color: colors.text }]}>{branch.totalHours}h</Text>
                                                <Text style={[styles.branchStatLabel, { color: colors.textSecondary }]}>Hours</Text>
                                            </View>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Recent Attendance */}
                        {metrics.recentAttendance && metrics.recentAttendance.length > 0 && (
                            <View style={styles.section}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Attendance</Text>
                                {metrics.recentAttendance.map((record) => (
                                    <View key={record.id} style={[styles.recordCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <View style={styles.recordHeader}>
                                            <View style={styles.recordDate}>
                                                <Text style={[styles.recordDateText, { color: colors.text }]}>{formatDate(record.date)}</Text>
                                                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(record.status) + '20' }]}>
                                                    <Ionicons
                                                        name={getStatusIcon(record.status) as any}
                                                        size={14}
                                                        color={getStatusColor(record.status)}
                                                    />
                                                    <Text style={[styles.statusBadgeText, { color: getStatusColor(record.status) }]}>
                                                        {record.status}
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>
                                        <View style={styles.recordDetails}>
                                            <View style={styles.recordDetailItem}>
                                                <Ionicons name="log-in-outline" size={16} color={colors.textSecondary} />
                                                <Text style={[styles.recordDetailText, { color: colors.text }]}>
                                                    {formatTime(record.clockIn)}
                                                </Text>
                                            </View>
                                            {record.clockOut && (
                                                <View style={styles.recordDetailItem}>
                                                    <Ionicons name="log-out-outline" size={16} color={colors.textSecondary} />
                                                    <Text style={[styles.recordDetailText, { color: colors.text }]}>
                                                        {formatTime(record.clockOut)}
                                                    </Text>
                                                </View>
                                            )}
                                            {record.hoursWorked && (
                                                <View style={styles.recordDetailItem}>
                                                    <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
                                                    <Text style={[styles.recordDetailText, { color: colors.text }]}>
                                                        {typeof record.hoursWorked === 'number'
                                                            ? record.hoursWorked.toFixed(2)
                                                            : record.hoursWorked}h
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                        {/* {record.branch && (
                                            <View style={styles.recordBranch}>
                                                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                                                <Text style={[styles.recordBranchText, { color: colors.textSecondary }]}>
                                                    {record.branch.name}
                                                </Text>
                                            </View>
                                        )} */}
                                    </View>
                                ))}
                            </View>
                        )}

                        {(!metrics.recentAttendance || metrics.recentAttendance.length === 0) && (
                            <View style={[styles.emptyState, { backgroundColor: colors.card }]}>
                                <Ionicons name="calendar-outline" size={64} color={colors.icon} />
                                <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>
                                    No attendance records found
                                </Text>
                                <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
                                    Your attendance records for the selected period will appear here
                                </Text>
                            </View>
                        )}
                    </>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        paddingHorizontal: 20,
        paddingVertical: 16,
        borderBottomWidth: 1,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: '700',
    },
    periodSelector: {
        flexDirection: 'row',
        gap: 8,
    },
    periodButton: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: '#f3f4f6',
    },
    periodButtonText: {
        fontSize: 12,
        fontWeight: '600',
    },
    scrollContent: {
        padding: 20,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
    },
    summaryGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 24,
    },
    summaryCard: {
        flex: 1,
        minWidth: '45%',
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        alignItems: 'center',
    },
    summaryValue: {
        fontSize: 24,
        fontWeight: '700',
        marginTop: 8,
    },
    summaryLabel: {
        fontSize: 12,
        marginTop: 4,
        textAlign: 'center',
    },
    section: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 12,
    },
    statusCard: {
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
    },
    statusRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
    },
    statusItem: {
        flex: 1,
        minWidth: '45%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    statusIndicator: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    statusLabel: {
        flex: 1,
        fontSize: 14,
    },
    statusValue: {
        fontSize: 16,
        fontWeight: '600',
    },
    branchCard: {
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 12,
    },
    branchHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    branchName: {
        fontSize: 16,
        fontWeight: '600',
    },
    branchStats: {
        flexDirection: 'row',
        gap: 24,
    },
    branchStatItem: {
        alignItems: 'flex-start',
    },
    branchStatValue: {
        fontSize: 18,
        fontWeight: '700',
    },
    branchStatLabel: {
        fontSize: 12,
        marginTop: 2,
    },
    recordCard: {
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        marginBottom: 12,
    },
    recordHeader: {
        marginBottom: 12,
    },
    recordDate: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    recordDateText: {
        fontSize: 15,
        fontWeight: '600',
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        gap: 4,
    },
    statusBadgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    recordDetails: {
        flexDirection: 'row',
        gap: 16,
        marginBottom: 8,
    },
    recordDetailItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    recordDetailText: {
        fontSize: 13,
    },
    recordBranch: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 8,
    },
    recordBranchText: {
        fontSize: 12,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        borderRadius: 12,
    },
    emptyStateText: {
        fontSize: 16,
        fontWeight: '600',
        marginTop: 16,
    },
    emptyStateSubtext: {
        fontSize: 14,
        marginTop: 8,
        textAlign: 'center',
    },
});

