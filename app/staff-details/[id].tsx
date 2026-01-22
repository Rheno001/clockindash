import AuthenticatedImage from '@/components/AuthenticatedImage';
import CustomAlert, { AlertButton, AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { api, getImageUrl, getUserById, getUserLeaveRequests } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Dimensions,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface UserProfile {
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: string;
    leave_balance: number;
    stats_score: number;
    branch?: {
        name: string;
        location_city?: string;
    };
    department?: {
        name: string;
    };
    created_at: string;
    profile_pic_url?: string;
    url?: string;
}

interface AttendanceSummary {
    totalDays: number;
    totalHours: string;
    attendanceRate: string;
    presentDays: number;
    lateDays: number;
    onLeaveDays: number;
    earlyExitDays: number;
}

export default function StaffDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const { userRole } = useAuth();

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [user, setUser] = useState<UserProfile | null>(null);
    const [attendance, setAttendance] = useState<AttendanceSummary | null>(null);
    const [tickets, setTickets] = useState<any[]>([]);
    const [userLeaves, setUserLeaves] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState<'overview' | 'attendance' | 'tickets' | 'permissions'>('overview');

    // Check if current user is admin
    const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

    // Custom Alert State
    const [alertConfig, setAlertConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        type: AlertType;
        buttons: AlertButton[];
    }>({
        visible: false,
        title: "",
        message: "",
        type: "info",
        buttons: [{ text: "OK", style: "default" }],
    });

    const showAlert = (
        title: string,
        message: string,
        type: AlertType = "success",
        buttons: AlertButton[] = [{ text: "OK", style: "default" }]
    ) => {
        setAlertConfig({
            visible: true,
            title,
            message,
            type,
            buttons,
        });
    };

    useEffect(() => {
        fetchAllData();
    }, [id]);

    const fetchAllData = async () => {
        if (!id) return;

        try {
            setLoading(true);
            const token = await getToken();
            if (token) {
                // Ensure api uses the token
                api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
            }

            // 1. Fetch User Profile
            const userRes = await getUserById(id as string);
            const userData = userRes.data?.data || userRes.data;
            setUser(userData);

            // 2. Fetch Attendance Metrics for this user
            try {
                const { getAttendanceStats } = await import('@/services/api');
                const metricsRes = await getAttendanceStats({ userId: id as string, period: '90' });
                if (metricsRes.data?.status === 'success') {
                    const data = metricsRes.data.data;
                    // The userMetrics might be an array if userId was null, but here it should be for the specific user
                    // Our controller returns paginated userMetrics
                    const specificUserMetric = data.userMetrics && data.userMetrics.length > 0 ? data.userMetrics[0] : null;

                    if (specificUserMetric) {
                        setAttendance({
                            totalDays: specificUserMetric.totalDays,
                            totalHours: specificUserMetric.totalHours,
                            attendanceRate: specificUserMetric.attendanceRate,
                            presentDays: specificUserMetric.presentDays,
                            lateDays: specificUserMetric.lateDays,
                            onLeaveDays: specificUserMetric.onLeaveDays,
                            earlyExitDays: specificUserMetric.earlyExitDays
                        });
                    }
                }
            } catch (err) {
                console.log("Failed to fetch user metrics", err);
            }

            // 3. Fetch Tickets
            try {
                const ticketsRes = await api.get('/api/tickets');
                if (ticketsRes.data?.status === 'success') {
                    const allTickets = ticketsRes.data.data || [];
                    const userTickets = allTickets.filter((t: any) => t.target_user_id === id);
                    setTickets(userTickets);
                }
            } catch (err) {
                console.log("Failed to fetch tickets", err);
            }

            // 4. Fetch Leave Requests (Permissions)
            try {
                if (isAdmin) {
                    const leavesRes = await getUserLeaveRequests(id as string);
                    if (leavesRes.data?.status === 'success') {
                        setUserLeaves(leavesRes.data.data || []);
                    }
                }
            } catch (err) {
                console.log("Failed to fetch leave requests", err);
            }

        } catch (error: any) {
            console.error("Staff details fetch error:", error);
            console.error("Error details:", {
                message: error?.message,
                response: error?.response?.data,
                status: error?.response?.status,
                config: {
                    url: error?.config?.url,
                    method: error?.config?.method,
                    headers: error?.config?.headers
                }
            });
            showAlert("Error", `Failed to load staff details: ${error?.response?.data?.message || error?.message || 'Unknown error'}`, "error");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchAllData();
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Assembling data...</Text>
            </SafeAreaView>
        );
    }

    if (!user) {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}>
                <Ionicons name="alert-circle" size={60} color={colors.error || "#ef4444"} />
                <Text style={[styles.errorText, { color: colors.textSecondary }]}>Staff member not found</Text>
                <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.primary }]} onPress={() => router.back()}>
                    <Text style={styles.backButtonText}>Go Back</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    const renderOverview = () => (
        <View style={styles.tabContent}>
            {/* Contact Section */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Contact Information</Text>

                <View style={styles.infoRow}>
                    <View style={[styles.infoIconBox, { backgroundColor: colors.primary + '15' }]}>
                        <Ionicons name="mail" size={20} color={colors.primary} />
                    </View>
                    <View style={styles.infoText}>
                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Email Address</Text>
                        <Text style={[styles.infoValue, { color: colors.text }]}>{user.email}</Text>
                    </View>
                </View>

                <View style={styles.infoRow}>
                    <View style={[styles.infoIconBox, { backgroundColor: "#3b82f615" }]}>
                        <Ionicons name="call" size={20} color="#3b82f6" />
                    </View>
                    <View style={styles.infoText}>
                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Phone Number</Text>
                        <Text style={[styles.infoValue, { color: colors.text }]}>{user.phone || "Not provided"}</Text>
                    </View>
                </View>
            </View>

            {/* Employment Section */}
            <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>Employment Details</Text>

                <View style={styles.infoRow}>
                    <View style={[styles.infoIconBox, { backgroundColor: "#8b5cf615" }]}>
                        <Ionicons name="business" size={20} color="#8b5cf6" />
                    </View>
                    <View style={styles.infoText}>
                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Branch</Text>
                        <Text style={[styles.infoValue, { color: colors.text }]}>{user.branch?.name || "N/A"}</Text>
                    </View>
                </View>

                <View style={styles.infoRow}>
                    <View style={[styles.infoIconBox, { backgroundColor: "#f59e0b15" }]}>
                        <Ionicons name="layers" size={20} color="#f59e0b" />
                    </View>
                    <View style={styles.infoText}>
                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Department</Text>
                        <Text style={[styles.infoValue, { color: colors.text }]}>{user.department?.name || "N/A"}</Text>
                    </View>
                </View>

                <View style={styles.infoRow}>
                    <View style={[styles.infoIconBox, { backgroundColor: "#10b98115" }]}>
                        <Ionicons name="calendar" size={20} color="#10b981" />
                    </View>
                    <View style={styles.infoText}>
                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Joined Date</Text>
                        <Text style={[styles.infoValue, { color: colors.text }]}>
                            {new Date(user.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                        </Text>
                    </View>
                </View>
            </View>

            {/* Balances Section */}
            <View style={styles.balanceGrid}>
                <View style={[styles.balanceCard, { backgroundColor: colors.card }]}>
                    <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Leave Balance</Text>
                    <Text style={[styles.balanceValue, { color: "#3b82f6" }]}>{user.leave_balance}d</Text>
                </View>
                <View style={[styles.balanceCard, { backgroundColor: colors.card }]}>
                    <Text style={[styles.balanceLabel, { color: colors.textSecondary }]}>Perf. Score</Text>
                    <Text style={[styles.balanceValue, { color: user.stats_score >= 80 ? "#10b981" : user.stats_score >= 50 ? "#f59e0b" : "#ef4444" }]}>
                        {user.stats_score}
                    </Text>
                </View>
            </View>

            {/* Appraisal Action */}
            {isAdmin && (
                <TouchableOpacity
                    style={[styles.appraisalActionBtn, { backgroundColor: colors.primary + '10', borderColor: colors.primary }]}
                    onPress={() => router.push({
                        pathname: "/manage-appraisals",
                        params: { userId: user.id, userName: user.name }
                    })}
                >
                    <Ionicons name="bar-chart" size={20} color={colors.primary} />
                    <Text style={[styles.appraisalActionText, { color: colors.primary }]}>View Monthly Appraisal Reports</Text>
                    <Ionicons name="chevron-forward" size={18} color={colors.primary} />
                </TouchableOpacity>
            )}
        </View>
    );

    const renderAttendance = () => (
        <View style={styles.tabContent}>
            {attendance ? (
                <>
                    <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>Attendance Summary (90 Days)</Text>

                        <View style={styles.metricRow}>
                            <View style={styles.metricItem}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>{attendance.attendanceRate}</Text>
                                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Rate</Text>
                            </View>
                            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
                            <View style={styles.metricItem}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>{attendance.totalDays}</Text>
                                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Days</Text>
                            </View>
                            <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
                            <View style={styles.metricItem}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>{attendance.totalHours}</Text>
                                <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>Hours</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.statsList}>
                        <View style={[styles.statRow, { backgroundColor: colors.card }]}>
                            <View style={[styles.statDot, { backgroundColor: "#10b981" }]} />
                            <Text style={[styles.statLabel, { color: colors.text }]}>Present Days</Text>
                            <Text style={[styles.statValueCompact, { color: colors.text }]}>{attendance.presentDays}</Text>
                        </View>
                        <View style={[styles.statRow, { backgroundColor: colors.card }]}>
                            <View style={[styles.statDot, { backgroundColor: "#f59e0b" }]} />
                            <Text style={[styles.statLabel, { color: colors.text }]}>Late Arrivals</Text>
                            <Text style={[styles.statValueCompact, { color: colors.text }]}>{attendance.lateDays}</Text>
                        </View>
                        <View style={[styles.statRow, { backgroundColor: colors.card }]}>
                            <View style={[styles.statDot, { backgroundColor: "#3b82f6" }]} />
                            <Text style={[styles.statLabel, { color: colors.text }]}>Early Exits</Text>
                            <Text style={[styles.statValueCompact, { color: colors.text }]}>{attendance.earlyExitDays}</Text>
                        </View>
                        <View style={[styles.statRow, { backgroundColor: colors.card }]}>
                            <View style={[styles.statDot, { backgroundColor: "#8b5cf6" }]} />
                            <Text style={[styles.statLabel, { color: colors.text }]}>On Leave</Text>
                            <Text style={[styles.statValueCompact, { color: colors.text }]}>{attendance.onLeaveDays}</Text>
                        </View>
                    </View>
                </>
            ) : (
                <View style={styles.emptyContainer}>
                    <Ionicons name="calendar-outline" size={48} color={colors.textSecondary + '50'} />
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No attendance data found</Text>
                </View>
            )}
        </View>
    );

    const renderTickets = () => (
        <View style={styles.tabContent}>
            {tickets.length > 0 ? (
                tickets.map((ticket, index) => (
                    <View key={ticket.id || index} style={[styles.ticketCard, { backgroundColor: colors.card, borderLeftColor: ticket.severity === 3 ? "#ef4444" : ticket.severity === 2 ? "#f59e0b" : "#3b82f6" }]}>
                        <View style={styles.ticketHeader}>
                            <Text style={[styles.ticketTitle, { color: colors.text }]}>{ticket.title}</Text>
                            <View style={[styles.ticketStatus, { backgroundColor: ticket.status === 'RESOLVED' ? "#d1fae5" : "#fef3c7" }]}>
                                <Text style={[styles.ticketStatusText, { color: ticket.status === 'RESOLVED' ? "#065f46" : "#92400e" }]}>{ticket.status}</Text>
                            </View>
                        </View>
                        <Text style={[styles.ticketDesc, { color: colors.textSecondary }]} numberOfLines={2}>{ticket.description}</Text>
                        <View style={styles.ticketMeta}>
                            <Text style={[styles.ticketDate, { color: colors.textSecondary }]}>
                                Issued: {new Date(ticket.created_at).toLocaleDateString()}
                            </Text>
                            <View style={styles.severityContainer}>
                                <Text style={[styles.severityLabel, { color: colors.textSecondary }]}>Severity:</Text>
                                <View style={[styles.severityDot, { backgroundColor: ticket.severity === 3 ? "#ef4444" : ticket.severity === 2 ? "#f59e0b" : "#3b82f6" }]} />
                            </View>
                        </View>
                    </View>
                ))
            ) : (
                <View style={styles.emptyContainer}>
                    <Ionicons name="receipt-outline" size={48} color={colors.textSecondary + '50'} />
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No disciplinary tickets for this user</Text>
                </View>
            )}
        </View>
    );

    const renderPermissions = () => (
        <View style={styles.tabContent}>
            <View style={[styles.sectionCard, { backgroundColor: colors.card, marginBottom: 20 }]}>
                <View style={styles.roleHeader}>
                    <View style={[styles.roleIconBox, { backgroundColor: colors.primary + '20' }]}>
                        <Ionicons name="document-text" size={32} color={colors.primary} />
                    </View>
                    <View style={styles.roleInfo}>
                        <Text style={[styles.roleTitle, { color: colors.text }]}>Permission History</Text>
                        <Text style={[styles.roleSubtitle, { color: colors.textSecondary }]}>
                            Track all time-off permissions for this staff member
                        </Text>
                    </View>
                </View>
            </View>

            {userLeaves.length > 0 ? (
                userLeaves.map((leave, index) => (
                    <View key={leave.id || index} style={[styles.permissionCard, { backgroundColor: colors.card }]}>
                        <View style={styles.permissionHeader}>
                            <View style={[styles.permissionIcon, {
                                backgroundColor: leave.status === 'APPROVED' ? '#d1fae5' : leave.status === 'REJECTED' ? '#fee2e2' : '#fef3c7'
                            }]}>
                                <Ionicons
                                    name={leave.status === 'APPROVED' ? "checkmark-circle" : leave.status === 'REJECTED' ? "close-circle" : "time"}
                                    size={20}
                                    color={leave.status === 'APPROVED' ? "#065f46" : leave.status === 'REJECTED' ? "#991b1b" : "#92400e"}
                                />
                            </View>
                            <View style={{ flex: 1 }}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <Text style={[styles.permissionLabel, { color: colors.text }]}>{leave.type}</Text>
                                    <View style={[styles.ticketStatus, { backgroundColor: leave.status === 'APPROVED' ? "#d1fae5" : leave.status === 'REJECTED' ? "#fee2e2" : "#fef3c7" }]}>
                                        <Text style={[styles.ticketStatusText, { color: leave.status === 'APPROVED' ? "#065f46" : leave.status === 'REJECTED' ? "#991b1b" : "#92400e" }]}>{leave.status}</Text>
                                    </View>
                                </View>
                                <Text style={[styles.permissionDateRange, { color: colors.textSecondary }]}>
                                    {new Date(leave.start_date).toLocaleDateString()} - {new Date(leave.end_date).toLocaleDateString()}
                                </Text>
                            </View>
                        </View>
                        <Text style={[styles.permissionDescription, { color: colors.textSecondary, paddingLeft: 0, marginTop: 8 }]}>
                            {leave.reason}
                        </Text>
                        {leave.approval_history && leave.approval_history.length > 0 && (
                            <View style={{ marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 8 }}>
                                <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, marginBottom: 4 }}>History:</Text>
                                {leave.approval_history.map((h: string, i: number) => (
                                    <Text key={i} style={{ fontSize: 11, color: colors.textSecondary }}>• {h}</Text>
                                ))}
                            </View>
                        )}
                    </View>
                ))
            ) : (
                <View style={styles.emptyContainer}>
                    <Ionicons name="document-text-outline" size={48} color={colors.textSecondary + '50'} />
                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No permission history found</Text>
                </View>
            )}
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            <CustomAlert
                visible={alertConfig.visible}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                buttons={alertConfig.buttons}
                onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
            />

            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitleText, { color: colors.text }]}>Staff Profile</Text>
                <TouchableOpacity onPress={handleRefresh} style={styles.headerBtn}>
                    <Ionicons name="sync" size={24} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} />}
            >
                {/* Profile Header */}
                <View style={[styles.profileHeader, { backgroundColor: colors.card }]}>
                    <View style={styles.avatarWrapper}>
                        {user.profile_pic_url || user.url ? (
                            <AuthenticatedImage uri={getImageUrl(user.profile_pic_url || user.url)} style={styles.avatarImage} />
                        ) : (
                            <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary }]}>
                                <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
                            </View>
                        )}
                        {/* <View style={[styles.roleBadgeHeader, { backgroundColor: colors.primary }]}>
                            <Text style={styles.roleTextHeader}>{user.role}</Text>
                        </View> */}
                    </View>
                    <Text style={[styles.profileName, { color: colors.text }]}>{user.name}</Text>
                    <Text style={[styles.profileEmail, { color: colors.textSecondary }]}>{user.role}</Text>
                </View>

                {/* Tab Navigator */}
                <View style={[styles.tabBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'overview' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }]}
                        onPress={() => setActiveTab('overview')}
                    >
                        <Text style={[styles.tabText, { color: activeTab === 'overview' ? colors.primary : colors.textSecondary }]}>Overview</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'attendance' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }]}
                        onPress={() => setActiveTab('attendance')}
                    >
                        <Text style={[styles.tabText, { color: activeTab === 'attendance' ? colors.primary : colors.textSecondary }]}>Attendance</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.tabItem, activeTab === 'tickets' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }]}
                        onPress={() => setActiveTab('tickets')}
                    >
                        <Text style={[styles.tabText, { color: activeTab === 'tickets' ? colors.primary : colors.textSecondary }]}>Tickets</Text>
                    </TouchableOpacity>
                    {isAdmin && (
                        <TouchableOpacity
                            style={[styles.tabItem, activeTab === 'permissions' && { borderBottomColor: colors.primary, borderBottomWidth: 3 }]}
                            onPress={() => setActiveTab('permissions')}
                        >
                            <Text style={[styles.tabText, { color: activeTab === 'permissions' ? colors.primary : colors.textSecondary }]}>Permissions</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {/* Tab Content */}
                {activeTab === 'overview' && renderOverview()}
                {activeTab === 'attendance' && renderAttendance()}
                {activeTab === 'tickets' && renderTickets()}
                {activeTab === 'permissions' && isAdmin && renderPermissions()}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '500',
    },
    errorText: {
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: 20,
        marginBottom: 20,
    },
    backButton: {
        paddingHorizontal: 25,
        paddingVertical: 12,
        borderRadius: 12,
    },
    backButtonText: {
        color: '#fff',
        fontWeight: '700',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
    },
    headerBtn: {
        padding: 5,
    },
    headerTitleText: {
        fontSize: 18,
        fontWeight: '700',
    },
    scrollContent: {
        paddingBottom: 40,
    },
    profileHeader: {
        alignItems: 'center',
        paddingVertical: 30,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
    },
    avatarWrapper: {
        position: 'relative',
        marginBottom: 20,
    },
    appraisalActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        marginTop: 16,
        borderWidth: 1,
        borderStyle: 'dashed',
    },
    appraisalActionText: {
        flex: 1,
        marginLeft: 12,
        fontSize: 14,
        fontWeight: '700',
    },
    avatarImage: {
        width: 100,
        height: 100,
        borderRadius: 50,
    },
    avatarPlaceholder: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        color: '#fff',
        fontSize: 40,
        fontWeight: '800',
    },
    roleBadgeHeader: {
        position: 'absolute',
        bottom: -5,
        right: -5,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
        borderWidth: 3,
        borderColor: '#fff',
    },
    roleTextHeader: {
        color: '#fff',
        fontSize: 10,
        fontWeight: '700',
    },
    profileName: {
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 5,
    },
    profileEmail: {
        fontSize: 14,
        opacity: 0.7,
    },
    tabBar: {
        flexDirection: 'row',
        marginTop: 20,
        borderBottomWidth: 1,
    },
    tabItem: {
        flex: 1,
        paddingVertical: 15,
        alignItems: 'center',
    },
    tabText: {
        fontSize: 14,
        fontWeight: '700',
    },
    tabContent: {
        padding: 20,
    },
    sectionCard: {
        borderRadius: 20,
        padding: 16,
        marginBottom: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 16,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    infoIconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    infoText: {
        flex: 1,
    },
    infoLabel: {
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 2,
    },
    infoValue: {
        fontSize: 14,
        fontWeight: '700',
    },
    balanceGrid: {
        flexDirection: 'row',
        gap: 12,
    },
    balanceCard: {
        flex: 1,
        borderRadius: 20,
        padding: 16,
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
    },
    balanceLabel: {
        fontSize: 11,
        fontWeight: '600',
        marginBottom: 10,
    },
    balanceValue: {
        fontSize: 24,
        fontWeight: '800',
    },
    metricRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
        paddingVertical: 10,
    },
    metricItem: {
        alignItems: 'center',
    },
    metricValue: {
        fontSize: 18,
        fontWeight: '800',
        marginBottom: 4,
    },
    metricLabel: {
        fontSize: 11,
        fontWeight: '600',
    },
    metricDivider: {
        width: 1,
        height: 30,
    },
    statsList: {
        gap: 12,
    },
    statRow: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        elevation: 1,
    },
    statDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 12,
    },
    statLabel: {
        flex: 1,
        fontSize: 14,
        fontWeight: '600',
    },
    statValueCompact: {
        fontSize: 16,
        fontWeight: '800',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 50,
    },
    emptyText: {
        marginTop: 15,
        fontSize: 14,
        fontWeight: '500',
    },
    ticketCard: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        borderLeftWidth: 5,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
    },
    ticketHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    ticketTitle: {
        fontSize: 15,
        fontWeight: '700',
    },
    ticketStatus: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 8,
    },
    ticketStatusText: {
        fontSize: 10,
        fontWeight: '800',
    },
    ticketDesc: {
        fontSize: 13,
        lineHeight: 18,
        marginBottom: 12,
    },
    ticketMeta: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    ticketDate: {
        fontSize: 11,
    },
    severityContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    severityLabel: {
        fontSize: 11,
        marginRight: 6,
    },
    severityDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    // Permissions Tab Styles
    roleHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 4,
    },
    roleIconBox: {
        width: 60,
        height: 60,
        borderRadius: 30,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    roleInfo: {
        flex: 1,
    },
    roleTitle: {
        fontSize: 20,
        fontWeight: '800',
        textTransform: 'capitalize',
        marginBottom: 4,
    },
    roleSubtitle: {
        fontSize: 13,
        fontWeight: '500',
    },
    permissionSectionTitle: {
        fontSize: 14,
        fontWeight: '700',
        marginBottom: 12,
        marginTop: 8,
        paddingHorizontal: 4,
    },
    permissionCard: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 12,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
    },
    permissionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    permissionIcon: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    permissionLabel: {
        fontSize: 15,
        fontWeight: '700',
        flex: 1,
    },
    permissionDescription: {
        fontSize: 13,
        lineHeight: 18,
        paddingLeft: 44,
    },
    permissionDateRange: {
        fontSize: 12,
        fontWeight: '500',
        marginTop: 2,
    }
});
