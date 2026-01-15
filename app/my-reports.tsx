import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getMyAttendanceMetrics, setAuthToken } from '@/services/api';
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
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface AttendanceSummary {
    totalDays: number;
    period: string;
    totalHours: string;
    averageHoursPerDay: string | number;
    presentDays: number;
    lateDays: number;
    onLeaveDays: number;
    earlyExitDays: number;
    attendanceRate: string;
}

interface BranchBreakdown {
    branchId: string;
    branchName: string;
    daysAttended: number;
    totalHours: string;
}

interface RecentAttendance {
    id: string;
    date: string;
    clockIn: string;
    clockOut?: string;
    hoursWorked?: number | string;
    status: string;
    branch?: {
        id: string;
        name: string;
        address?: string;
    };
    isManualOverride: boolean;
}

export default function MyReportsScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedPeriod, setSelectedPeriod] = useState<'7' | '30' | '90'>('30');

    // Data
    const [summary, setSummary] = useState<AttendanceSummary | null>(null);
    const [branchBreakdown, setBranchBreakdown] = useState<BranchBreakdown[]>([]);
    const [recentAttendance, setRecentAttendance] = useState<RecentAttendance[]>([]);

    useEffect(() => {
        fetchMyMetrics();
    }, [selectedPeriod]);

    const fetchMyMetrics = async () => {
        try {
            setLoading(true);
            const token = await getToken();
            if (token) setAuthToken(token);

            const response = await getMyAttendanceMetrics({ period: selectedPeriod }) as any;

            if (response.data?.status === 'success') {
                const data = response.data.data;
                setSummary(data.summary);
                setBranchBreakdown(data.branchBreakdown || []);
                setRecentAttendance(data.recentAttendance || []);
            }
        } catch (error: any) {
            console.error("Failed to fetch my metrics:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchMyMetrics();
    };

    const formatTime = (timestamp?: string) => {
        if (!timestamp) return '--:--';
        return new Date(timestamp).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (timestamp: string) => {
        return new Date(timestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'short' });
    };

    const getStatusColor = (status?: string) => {
        switch (status?.toUpperCase()) {
            case 'PRESENT': return '#10b981';
            case 'ABSENT': return '#ef4444';
            case 'LATE': return '#f59e0b';
            case 'EARLY_EXIT': return '#3b82f6';
            case 'ON_LEAVE': return '#8b5cf6';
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

    // Main stat card component
    const StatCard = ({ icon, color, value, label, isLarge }: { icon: any, color: string, value: string | number, label: string, isLarge?: boolean }) => (
        <View style={[styles.statCard, isLarge && styles.statCardLarge, { backgroundColor: colors.card, shadowColor: "#000" }]}>
            <View style={[styles.statIconContainer, { backgroundColor: color + '15' }]}>
                <Ionicons name={icon} size={isLarge ? 26 : 20} color={color} />
            </View>
            <Text style={[styles.statValue, isLarge && styles.statValueLarge, { color: colors.text }]}>{value}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{label}</Text>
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
                <Text style={[styles.headerTitle, { color: colors.text }]}>My Reports</Text>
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
                <View style={[styles.periodSelector, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    {[
                        { value: '7', label: 'Last 7 Days' },
                        { value: '30', label: 'Last 30 Days' },
                        { value: '90', label: 'Last 90 Days' },
                    ].map((period) => (
                        <TouchableOpacity
                            key={period.value}
                            activeOpacity={0.7}
                            style={[
                                styles.periodButton,
                                selectedPeriod === period.value && [styles.periodButtonActive, { backgroundColor: colors.primary }]
                            ]}
                            onPress={() => setSelectedPeriod(period.value as any)}
                        >
                            <Text style={[
                                styles.periodButtonText,
                                { color: selectedPeriod === period.value ? '#fff' : colors.textSecondary }
                            ]}>
                                {period.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {loading && !refreshing ? (
                    <View style={styles.loadingWrapper}>
                        <ActivityIndicator size="large" color={colors.primary} />
                        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading your reports...</Text>
                    </View>
                ) : (
                    <>
                        {/* Overview Section */}
                        {summary && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Overview</Text>
                                    <View style={[styles.periodBadge, { backgroundColor: colors.primary + '15' }]}>
                                        <Text style={[styles.periodBadgeText, { color: colors.primary }]}>{summary.period}</Text>
                                    </View>
                                </View>

                                {/* Main Stats Grid */}
                                <View style={styles.mainStatsGrid}>
                                    <StatCard
                                        icon="calendar-outline"
                                        color="#10b981"
                                        value={summary.totalDays}
                                        label="Days Worked"
                                        isLarge
                                    />
                                    <StatCard
                                        icon="time-outline"
                                        color="#3b82f6"
                                        value={`${summary.totalHours}h`}
                                        label="Total Hours"
                                        isLarge
                                    />
                                </View>

                                <View style={styles.statsGrid}>
                                    <StatCard icon="checkmark-circle" color="#10b981" value={summary.presentDays} label="Present" />
                                    <StatCard icon="time" color="#f59e0b" value={summary.lateDays} label="Late" />
                                    <StatCard icon="exit" color="#3b82f6" value={summary.earlyExitDays} label="Early Exit" />
                                    <StatCard icon="calendar" color="#8b5cf6" value={summary.onLeaveDays} label="On Leave" />
                                </View>

                                {/* Performance Card */}
                                <View style={[styles.performanceCard, { backgroundColor: colors.card }]}>
                                    <View style={styles.performanceHeader}>
                                        <MaterialCommunityIcons name="chart-line" size={22} color={colors.primary} />
                                        <Text style={[styles.performanceTitle, { color: colors.text }]}>Performance</Text>
                                    </View>
                                    <View style={styles.performanceContent}>
                                        <View style={styles.performanceItem}>
                                            <Text style={[styles.performanceLabel, { color: colors.textSecondary }]}>Attendance Rate</Text>
                                            <Text style={[styles.performanceValue, { color: parseFloat(summary.attendanceRate) > 80 ? '#10b981' : '#f59e0b' }]}>
                                                {summary.attendanceRate}
                                            </Text>
                                        </View>
                                        <View style={[styles.performanceDivider, { backgroundColor: colors.border }]} />
                                        <View style={styles.performanceItem}>
                                            <Text style={[styles.performanceLabel, { color: colors.textSecondary }]}>Avg. Hours/Day</Text>
                                            <Text style={[styles.performanceValue, { color: colors.text }]}>{summary.averageHoursPerDay}h</Text>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        )}

                        {/* Branch Breakdown Section */}
                        {branchBreakdown.length > 0 && (
                            <View style={styles.section}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>Branch Activity</Text>
                                {branchBreakdown.map((branch, index) => (
                                    <View key={branch.branchId} style={[styles.branchCard, { backgroundColor: colors.card }]}>
                                        <View style={[styles.branchIcon, { backgroundColor: colors.background }]}>
                                            <Ionicons name="business-outline" size={20} color={colors.primary} />
                                        </View>
                                        <View style={styles.branchInfo}>
                                            <Text style={[styles.branchName, { color: colors.text }]}>{branch.branchName}</Text>
                                            <Text style={[styles.branchMeta, { color: colors.textSecondary }]}>
                                                {branch.daysAttended} days • {branch.totalHours} hours
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Recent Attendance Section */}
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Activity</Text>
                                <View style={[styles.countBadge, { backgroundColor: colors.primary + '15' }]}>
                                    <Text style={[styles.countText, { color: colors.primary }]}>{recentAttendance.length}</Text>
                                </View>
                            </View>

                            {recentAttendance.length > 0 ? (
                                recentAttendance.map((record) => (
                                    <View key={record.id} style={[styles.activityCard, { backgroundColor: colors.card }]}>
                                        <View style={styles.activityHeader}>
                                            <View style={styles.activityDateContainer}>
                                                <Text style={[styles.activityDate, { color: colors.text }]}>{formatDate(record.date)}</Text>
                                                {record.branch && (
                                                    <Text style={[styles.activityBranch, { color: colors.textSecondary }]}>{record.branch.name}</Text>
                                                )}
                                            </View>
                                            <View style={[styles.statusPill, { backgroundColor: getStatusColor(record.status) + '15' }]}>
                                                <Ionicons name={getStatusIcon(record.status) as any} size={12} color={getStatusColor(record.status)} />
                                                <Text style={[styles.statusPillText, { color: getStatusColor(record.status) }]}>{record.status}</Text>
                                            </View>
                                        </View>

                                        <View style={[styles.activityDetails, { backgroundColor: colors.background }]}>
                                            <View style={styles.activityTimeBlock}>
                                                <Text style={[styles.activityTimeLabel, { color: colors.textSecondary }]}>IN</Text>
                                                <Text style={[styles.activityTimeValue, { color: colors.text }]}>{formatTime(record.clockIn)}</Text>
                                            </View>
                                            <View style={[styles.activityDivider, { backgroundColor: colors.border }]} />
                                            <View style={styles.activityTimeBlock}>
                                                <Text style={[styles.activityTimeLabel, { color: colors.textSecondary }]}>OUT</Text>
                                                <Text style={[styles.activityTimeValue, { color: colors.text }]}>{formatTime(record.clockOut)}</Text>
                                            </View>
                                            <View style={[styles.activityDivider, { backgroundColor: colors.border }]} />
                                            <View style={styles.activityTimeBlock}>
                                                <Text style={[styles.activityTimeLabel, { color: colors.textSecondary }]}>HOURS</Text>
                                                <Text style={[styles.activityTimeValue, { color: colors.primary, fontWeight: '800' }]}>
                                                    {record.hoursWorked || '--'}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                ))
                            ) : (
                                <View style={styles.emptyContainer}>
                                    <MaterialCommunityIcons name="clipboard-text-clock-outline" size={48} color={colors.textSecondary + '50'} />
                                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No attendance records found</Text>
                                </View>
                            )}
                        </View>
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
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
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
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    periodSelector: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: 16,
        marginBottom: 24,
        borderWidth: 1,
    },
    periodButton: {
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
    periodButtonText: {
        fontSize: 13,
        fontWeight: '600',
    },
    loadingWrapper: {
        padding: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
    },
    section: {
        marginBottom: 24,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    periodBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    periodBadgeText: {
        fontSize: 12,
        fontWeight: '600',
    },
    mainStatsGrid: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 12,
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
        elevation: 2,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    statCardLarge: {
        flex: 1,
        width: 'auto',
    },
    statIconContainer: {
        width: 38,
        height: 38,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    statValue: {
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 4,
    },
    statValueLarge: {
        fontSize: 28,
    },
    statLabel: {
        fontSize: 12,
        fontWeight: '600',
    },
    performanceCard: {
        borderRadius: 20,
        padding: 20,
        marginTop: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    performanceHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    performanceTitle: {
        fontSize: 16,
        fontWeight: '700',
    },
    performanceContent: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    performanceItem: {
        alignItems: 'center',
        flex: 1,
    },
    performanceLabel: {
        fontSize: 12,
        fontWeight: '500',
        marginBottom: 8,
    },
    performanceValue: {
        fontSize: 24,
        fontWeight: '800',
    },
    performanceDivider: {
        width: 1,
        height: 50,
    },
    branchCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        padding: 16,
        marginBottom: 10,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
    },
    branchIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 14,
    },
    branchInfo: {
        flex: 1,
    },
    branchName: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 4,
    },
    branchMeta: {
        fontSize: 13,
    },
    countBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
    },
    countText: {
        fontSize: 12,
        fontWeight: 'bold',
    },
    activityCard: {
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    activityHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 14,
    },
    activityDateContainer: {},
    activityDate: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 2,
    },
    activityBranch: {
        fontSize: 12,
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 10,
        gap: 4,
    },
    statusPillText: {
        fontSize: 10,
        fontWeight: '700',
        textTransform: 'uppercase',
    },
    activityDetails: {
        flexDirection: 'row',
        borderRadius: 14,
        padding: 12,
        alignItems: 'center',
    },
    activityTimeBlock: {
        flex: 1,
        alignItems: 'center',
    },
    activityTimeLabel: {
        fontSize: 10,
        fontWeight: '600',
        marginBottom: 4,
    },
    activityTimeValue: {
        fontSize: 14,
        fontWeight: '700',
    },
    activityDivider: {
        width: 1,
        height: 24,
        opacity: 0.5,
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#ccc',
        borderRadius: 20,
    },
    emptyText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '500',
    },
});
