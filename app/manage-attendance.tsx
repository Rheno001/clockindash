import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getDailyAttendanceMetrics, getMonthlyAttendanceMetrics, getWeeklyAttendanceMetrics, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';

import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface SummaryStats {
    totalEmployees?: number;
    totalRecords?: number;
    totalHours: string;
    averageHours?: string;
    presentCount: number;
    lateCount: number;
    onLeaveCount: number;
    absentCount?: number;
    earlyExitCount: number;
    punctualityRate: string;
}

// Daily Record
interface DailyRecord {
    id: string;
    userId: string;
    userName: string;
    userEmail: string;
    department: string;
    branch: string;
    clockIn: string;
    clockOut?: string;
    hoursWorked: string;
    status: string;
    isManualOverride: boolean;
}

// Aggregated User Metric (For Weekly/Monthly)
interface UserMetric {
    userId: string;
    userName: string;
    userEmail: string;
    department: string;
    totalDays: number;
    totalHours: string;
    presentDays: number;
    lateDays: number;
    earlyExitDays: number;
    attendanceRate: string;
}

export default function ManageAttendanceScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedPeriod, setSelectedPeriod] = useState<'day' | 'week' | 'month'>('day');

    // Data
    const [summary, setSummary] = useState<SummaryStats | null>(null);
    const [dailyRecords, setDailyRecords] = useState<DailyRecord[]>([]);
    const [userMetrics, setUserMetrics] = useState<UserMetric[]>([]);

    // Custom Alert State
    const [alertConfig, setAlertConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        type: AlertType;
        buttons?: { text: string; onPress?: () => void; style?: "default" | "cancel" | "destructive" }[];
    }>({
        visible: false,
        title: '',
        message: '',
        type: 'info'
    });

    const triggerAlert = (title: string, message: string, type: AlertType = 'info', buttons?: any[]) => {
        setAlertConfig({
            visible: true,
            title,
            message,
            type,
            buttons
        });
    };

    useEffect(() => {
        const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
        if (userRole && !allowedRoles.includes(userRole)) {
            triggerAlert("Access Denied", "Only Administrators can access attendance management.", "error", [
                { text: "OK", onPress: () => router.back() }
            ]);
            return;
        }
        fetchAttendanceData();
    }, [userRole, selectedPeriod]);

    const fetchAttendanceData = async () => {
        try {
            setLoading(true);
            const token = await getToken();
            if (token) setAuthToken(token);

            let response: any;

            if (selectedPeriod === 'day') {
                response = await getDailyAttendanceMetrics({ limit: '100' });
                if (response.data?.status === 'success') {
                    setSummary(response.data.data.summary);
                    setDailyRecords(response.data.data.records || []);
                }
            } else if (selectedPeriod === 'week') {
                response = await getWeeklyAttendanceMetrics({ limit: '100' });
                if (response.data?.status === 'success') {
                    setSummary(response.data.data.summary);
                    setUserMetrics(response.data.data.userMetrics || []);
                }
            } else if (selectedPeriod === 'month') {
                const now = new Date();
                response = await getMonthlyAttendanceMetrics({
                    year: now.getFullYear().toString(),
                    month: (now.getMonth() + 1).toString(),
                    limit: '100'
                });
                if (response.data?.status === 'success') {
                    setSummary(response.data.data.summary);
                    setUserMetrics(response.data.data.userMetrics || []);
                }
            }

        } catch (error: any) {
            console.error("Failed to fetch attendance data:", error);
            // Fallback empty state is handled by UI
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchAttendanceData();
    };

    const formatTime = (timestamp?: string) => {
        if (!timestamp) return '--:--';
        return new Date(timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const getStatusColor = (status?: string) => {
        switch (status?.toUpperCase()) {
            case 'PRESENT': return '#10b981'; // Green
            case 'ABSENT': return '#ef4444';  // Red
            case 'LATE': return '#f59e0b';    // Amber
            case 'EARLY_EXIT': return '#3b82f6'; // Blue
            case 'ON_LEAVE': return '#8b5cf6'; // Purple
            default: return colors.textSecondary;
        }
    };

    const getStatusIcon = (status?: string) => {
        switch (status?.toUpperCase()) {
            case 'PRESENT': return 'checkmark-circle';
            case 'ABSENT': return 'close-circle';
            case 'LATE': return 'time';
            case 'EARLY_EXIT': return 'exit';
            case 'ON_LEAVE': return 'calendar';
            default: return 'help-circle';
        }
    };

    const StatCard = ({ icon, color, value, label }: { icon: any, color: string, value: string | number, label: string }) => (
        <View style={[styles.statCard, { backgroundColor: colors.card, shadowColor: "#000" }]}>
            <View style={[styles.statHeader]}>
                <View style={[styles.statIconContainer, { backgroundColor: color + '15' }]}>
                    <Ionicons name={icon} size={22} color={color} />
                </View>
                {/* Optional trend indicator could go here */}
            </View>
            <View style={styles.statContent}>
                <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            <View style={[styles.header, { backgroundColor: colors.card }]}>
                <TouchableOpacity onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.background }]}>
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Attendance Board</Text>
                <TouchableOpacity onPress={handleRefresh} style={[styles.refreshButton, { backgroundColor: colors.primary + '15' }]}>
                    <Ionicons name="sync" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
                showsVerticalScrollIndicator={false}
            >
                {/* Period Selector */}
                <View style={[styles.periodSelectorDetails, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    {['day', 'week', 'month'].map((period) => (
                        <TouchableOpacity
                            key={period}
                            activeOpacity={0.7}
                            style={[
                                styles.periodButtonDetailed,
                                selectedPeriod === period && [styles.periodButtonActive, { backgroundColor: colors.primary }]
                            ]}
                            onPress={() => setSelectedPeriod(period as any)}
                        >
                            <Text style={[
                                styles.periodButtonText,
                                { color: selectedPeriod === period ? '#fff' : colors.textSecondary }
                            ]}>
                                {period === 'day' ? 'Daily' : period === 'week' ? 'Weekly' : 'Monthly'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {loading && !refreshing ? (
                    <View style={styles.loadingWrapper}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Crunching the numbers...</Text>
                    </View>
                ) : (
                    <>
                        {/* Summary Section */}
                        {summary && (
                            <View style={styles.statsSection}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>Overview</Text>
                                <View style={styles.statsGrid}>
                                    <StatCard
                                        icon="people"
                                        color="#10b981"
                                        value={summary.presentCount || 0}
                                        label="Present"
                                    />
                                    <StatCard
                                        icon="time"
                                        color="#f59e0b"
                                        value={summary.lateCount || 0}
                                        label="Late"
                                    />
                                    <StatCard
                                        icon="alert-circle"
                                        color="#ef4444"
                                        value={summary.absentCount ?? summary.totalRecords ?? 0}
                                        label={selectedPeriod === 'day' ? "Absent" : "Missing"}
                                    />
                                    <StatCard
                                        icon="speedometer"
                                        color="#3b82f6"
                                        value={summary.punctualityRate || '0%'}
                                        label="On Time"
                                    />
                                </View>
                            </View>
                        )}

                        {/* List Section */}
                        <View style={styles.listSection}>
                            <View style={styles.listHeaderDetails}>
                                <View>
                                    <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 4 }]}>
                                        {selectedPeriod === 'day' ? 'Today\'s Activity' : 'Performance Report'}
                                    </Text>
                                    <Text style={[styles.sectionSubtitle, { color: colors.textSecondary }]}>
                                        {selectedPeriod === 'day'
                                            ? new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
                                            : `Tracking employee performance`
                                        }
                                    </Text>
                                </View>
                                <View style={[styles.countBadge, { backgroundColor: colors.primary + '15' }]}>
                                    <Text style={[styles.countText, { color: colors.primary }]}>
                                        {selectedPeriod === 'day' ? dailyRecords.length : userMetrics.length}
                                    </Text>
                                </View>
                            </View>

                            {selectedPeriod === 'day' ? (
                                // DAILY RECORDS RENDER
                                dailyRecords.length > 0 ? (
                                    dailyRecords.map((record, index) => (
                                        <TouchableOpacity
                                            key={record.id}
                                            style={[
                                                styles.recordCardDetailed,
                                                { backgroundColor: colors.card, shadowColor: "#000" }
                                            ]}
                                            onPress={() => router.push(`/staff-details/${record.userId}` as any)}
                                        >
                                            <View style={styles.cardMainRow}>
                                                <View style={[styles.avatarContainer, { backgroundColor: colors.background }]}>
                                                    <Text style={[styles.avatarText, { color: colors.text }]}>
                                                        {record.userName.charAt(0)}
                                                    </Text>
                                                    <View style={[styles.statusDot, { backgroundColor: getStatusColor(record.status) }]} />
                                                </View>

                                                <View style={styles.userInfoCol}>
                                                    <Text style={[styles.userNameText, { color: colors.text }]} numberOfLines={1}>{record.userName}</Text>
                                                    <View style={styles.metaRow}>
                                                        <Ionicons name="business-outline" size={12} color={colors.textSecondary} />
                                                        <Text style={[styles.userBranchText, { color: colors.textSecondary }]} numberOfLines={1}>
                                                            {record.branch}
                                                        </Text>
                                                    </View>
                                                </View>

                                                <View style={[styles.statusPill, { backgroundColor: getStatusColor(record.status) + '15' }]}>
                                                    <Text style={[styles.statusPillText, { color: getStatusColor(record.status) }]}>{record.status}</Text>
                                                </View>
                                            </View>

                                            <View style={[styles.timeGrid, { borderColor: colors.border }]}>
                                                <View style={styles.timeBlock}>
                                                    <Text style={[styles.timeLabelSmall, { color: colors.textSecondary }]}>CLOCK IN</Text>
                                                    <Text style={[styles.timeValueLarge, { color: colors.text }]}>{formatTime(record.clockIn)}</Text>
                                                </View>
                                                <View style={[styles.timeDividerVertical, { backgroundColor: colors.border }]} />
                                                <View style={styles.timeBlock}>
                                                    <Text style={[styles.timeLabelSmall, { color: colors.textSecondary }]}>CLOCK OUT</Text>
                                                    <Text style={[styles.timeValueLarge, { color: colors.text }]}>{formatTime(record.clockOut)}</Text>
                                                </View>
                                                <View style={[styles.timeDividerVertical, { backgroundColor: colors.border }]} />
                                                <View style={styles.timeBlock}>
                                                    <Text style={[styles.timeLabelSmall, { color: colors.textSecondary }]}>DURATION</Text>
                                                    <Text style={[styles.timeValueLarge, { color: colors.primary, fontWeight: '800' }]}>{record.hoursWorked}h</Text>
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    ))
                                ) : (
                                    <View style={styles.emptyContainerDetails}>
                                        <MaterialCommunityIcons name="clock-outline" size={48} color={colors.textSecondary + '50'} />
                                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No activity recorded today</Text>
                                    </View>
                                )
                            ) : (
                                // WEEKLY/MONTHLY METRICS RENDER
                                userMetrics.length > 0 ? (
                                    userMetrics.map((metric) => (
                                        <TouchableOpacity
                                            key={metric.userId}
                                            style={[styles.recordCardDetailed, { backgroundColor: colors.card, shadowColor: "#000" }]}
                                            onPress={() => router.push(`/staff-details/${metric.userId}` as any)}
                                        >
                                            <View style={styles.cardMainRow}>
                                                <View style={[styles.avatarContainer, { backgroundColor: colors.background }]}>
                                                    <Text style={[styles.avatarText, { color: colors.text }]}>
                                                        {metric.userName.charAt(0)}
                                                    </Text>
                                                </View>

                                                <View style={styles.userInfoCol}>
                                                    <Text style={[styles.userNameText, { color: colors.text }]} numberOfLines={1}>{metric.userName}</Text>
                                                    <Text style={[styles.userBranchText, { color: colors.textSecondary }]}>{metric.department || 'General Staff'}</Text>
                                                </View>

                                                <View style={styles.ratingBox}>
                                                    <Text style={[styles.ratingValue, { color: parseFloat(metric.attendanceRate) > 85 ? '#10b981' : parseFloat(metric.attendanceRate) > 50 ? '#f59e0b' : '#ef4444' }]}>
                                                        {metric.attendanceRate}
                                                    </Text>
                                                    <Text style={[styles.ratingLabel, { color: colors.textSecondary }]}>Rate</Text>
                                                </View>
                                            </View>

                                            <View style={[styles.statsRow, { backgroundColor: colors.background }]}>
                                                <View style={styles.statItemCompact}>
                                                    <View style={[styles.iconDot, { backgroundColor: '#10b981' }]} />
                                                    <Text style={[styles.statValCompact, { color: colors.text }]}>{metric.presentDays} Days</Text>
                                                </View>
                                                <View style={styles.statItemCompact}>
                                                    <View style={[styles.iconDot, { backgroundColor: '#f59e0b' }]} />
                                                    <Text style={[styles.statValCompact, { color: colors.text }]}>{metric.lateDays} Late</Text>
                                                </View>
                                                <View style={styles.statItemCompact}>
                                                    <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
                                                    <Text style={[styles.statValCompact, { color: colors.text }]}>{metric.totalHours} hrs</Text>
                                                </View>
                                            </View>
                                        </TouchableOpacity>
                                    ))
                                ) : (
                                    <View style={styles.emptyContainerDetails}>
                                        <Ionicons name="stats-chart" size={48} color={colors.textSecondary + '50'} />
                                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No performance data found</Text>
                                    </View>
                                )
                            )}
                        </View>
                    </>
                )}
            </ScrollView>
            <CustomAlert
                visible={alertConfig.visible}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                buttons={alertConfig.buttons}
                onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
            />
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
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    refreshButton: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    periodSelectorDetails: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: 16,
        marginBottom: 20,
        borderWidth: 1,
    },
    periodButtonDetailed: {
        flex: 1,
        paddingVertical: 10,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    periodButtonActive: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    loadingWrapper: {
        padding: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statsSection: {
        marginBottom: 24,
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    statCard: {
        width: '48%',
        padding: 16,
        borderRadius: 20,
        elevation: 3,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        justifyContent: 'space-between',
        minHeight: 110,
    },
    statHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    statIconContainer: {
        width: 38,
        height: 38,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statContent: {
        gap: 2,
    },
    statValue: {
        fontSize: 26,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    statLabel: {
        fontSize: 13,
        fontWeight: '600',
    },
    listHeaderDetails: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        marginBottom: 16,
        paddingHorizontal: 4,
    },
    sectionSubtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    countBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    recordCardDetailed: {
        borderRadius: 20,
        padding: 16,
        marginBottom: 14,
        elevation: 2,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    cardMainRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    avatarContainer: {
        width: 48,
        height: 48,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        marginRight: 14,
    },
    avatarText: {
        fontSize: 18,
        fontWeight: '700',
    },
    statusDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        position: 'absolute',
        bottom: -2,
        right: -2,
        borderWidth: 2,
        borderColor: '#fff',
    },
    userInfoCol: {
        flex: 1,
        justifyContent: 'center',
    },
    userNameText: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 2,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    userBranchText: {
        fontSize: 12,
        fontWeight: '500',
    },
    statusPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
    },
    statusPillText: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
    },
    timeGrid: {
        flexDirection: 'row',
        borderTopWidth: 1,
        paddingTop: 16,
        alignItems: 'center',
    },
    timeBlock: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    timeDividerVertical: {
        width: 1,
        height: 24,
        opacity: 0.5,
    },
    timeLabelSmall: {
        fontSize: 10,
        fontWeight: '700',
        opacity: 0.7,
    },
    timeValueLarge: {
        fontSize: 15,
        fontWeight: '700',
    },
    ratingBox: {
        alignItems: 'flex-end',
    },
    ratingValue: {
        fontSize: 18,
        fontWeight: '800',
    },
    ratingLabel: {
        fontSize: 10,
        fontWeight: '600',
    },
    statsRow: {
        flexDirection: 'row',
        borderRadius: 14,
        padding: 10,
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    statItemCompact: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    iconDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    statValCompact: {
        fontSize: 13,
        fontWeight: '600',
    },
    emptyContainerDetails: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#ccc',
        borderRadius: 20,
        marginTop: 10,
    },
    emptyText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '500',
    },
    // Missing Styles Added Below
    backButton: {
        padding: 4,
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    periodButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    listSection: {
        flex: 1,
    },
    countText: {
        fontSize: 12,
        fontWeight: 'bold',
    },
});
