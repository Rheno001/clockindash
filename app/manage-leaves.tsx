import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { api, setAuthToken } from '@/services/api';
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

function getStatusColor(status: string | undefined | null) {
    switch (status) {
        case 'APPROVED': return '#10b981';
        case 'REJECTED': return '#ef4444';
        case 'PENDING': return '#f59e0b';
        case 'PARTIALLY_APPROVED': return '#3b82f6';
        default: return '#6b7280';
    }
}

interface LeaveRequest {
    id: string;
    user_id: string;
    type: string;
    reason: string;
    start_date: string;
    end_date: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'PARTIALLY_APPROVED';
    created_at: string;
    approval_history?: string[];
    current_approver_id?: string | null;
    user?: {
        id: string;
        name: string;
        email: string;
        role: string;
        department_id?: string;
        department?: {
            name: string;
        };
    };
}

export default function ManageLeavesScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();
    const [requests, setRequests] = useState<LeaveRequest[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [actingId, setActingId] = useState<string | null>(null);
    const [isManager, setIsManager] = useState(false);

    // Alert State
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

    const AlertComponent = () => (
        <CustomAlert
            visible={alertConfig.visible}
            title={alertConfig.title}
            message={alertConfig.message}
            type={alertConfig.type}
            buttons={alertConfig.buttons}
            onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
        />
    );

    useEffect(() => {
        const checkAccess = async () => {
            try {
                // Initialize auth first to ensure global token is set
                const { initAuthFromStore } = await import('@/services/auth');
                await initAuthFromStore();

                const userRes = await api.get('/api/lookups/users/me') as any;
                const userData = userRes.data?.data;
                const managerStatus = userData?.is_manager || ['CEO', 'ME_QC', 'ADMIN', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole || '');
                setIsManager(managerStatus);

                if (!managerStatus) {
                    triggerAlert("Access Denied", "You do not have permission to manage requests.", "error", [
                        { text: "OK", onPress: () => router.back() }
                    ]);
                    return;
                }
                fetchPendingRequests();
            } catch (e) {
                console.error("Access check failed", e);
                router.back();
            }
        };
        checkAccess();
    }, [userRole]);

    const fetchPendingRequests = async () => {
        try {
            const token = await getToken();
            if (!token) {
                console.error("No auth token available for fetching pending requests");
                return;
            }
            setAuthToken(token);

            const res: any = await api.get('/api/leave/pending');
            const data = res.data?.data || res.data;
            if (Array.isArray(data)) {
                setRequests(data);
            }
        } catch (e) {
            console.error("Failed to fetch pending leaves:", e);
            // Alert.alert("Error", "Could not load pending leave requests.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleResponse = async (id: string, status: 'APPROVED' | 'REJECTED') => {
        setActingId(id);
        try {
            const token = await getToken();
            if (!token) {
                triggerAlert("Authentication Error", "You must be logged in to perform this action.", "error");
                return;
            }
            setAuthToken(token);

            const res = await api.post(`/api/leave/${id}/respond`, { action: status === 'APPROVED' ? 'APPROVE' : 'REJECT' });
            const resData = res.data?.data || res.data;

            if (resData.status === 'APPROVED' || resData.status === 'REJECTED') {
                triggerAlert("Final Action", `Request ${status.toLowerCase()} successfully.`, "success");
                setRequests(prev => prev.filter(req => req.id !== id));
            } else {
                triggerAlert("Partial Approval", "Your approval has been recorded. It now moves to the next level (CEO/ME_QC).", "info");
                onRefresh();
            }
        } catch (e: any) {
            console.error("Failed to respond to leave:", e);
            const msg = e.response?.data?.message || e.message || "Failed to process request.";
            triggerAlert("Error", msg, "error");
        } finally {
            setActingId(null);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchPendingRequests();
    };



    if (loading) {
        return (
            <View style={[styles.centerContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading requests...</Text>
                <AlertComponent />
            </View>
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
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Manage Permissions</Text>
                <TouchableOpacity onPress={onRefresh} style={styles.refreshButton}>
                    <Ionicons name="refresh" size={22} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
                }
            >
                {requests.length > 0 ? (
                    requests.map((req) => (
                        <View key={req.id} style={[styles.requestCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                            <View style={styles.cardHeader}>
                                <View style={styles.userInfo}>
                                    <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                                        <Text style={styles.avatarText}>
                                            {(req.user?.name || 'U').charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                    <View>
                                        <Text style={[styles.userName, { color: colors.text }]}>{req.user?.name || 'Unknown User'}</Text>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}>
                                            <Text style={[styles.userRole, { color: colors.textSecondary }]}>{req.user?.role || 'Staff'}</Text>
                                            {req.user?.department?.name && (
                                                <>
                                                    <View style={[styles.dot, { backgroundColor: colors.textSecondary }]} />
                                                    <Text style={[styles.deptName, { color: colors.primary }]}>{req.user.department.name}</Text>
                                                </>
                                            )}
                                        </View>
                                    </View>
                                </View>
                                <View style={[styles.typeBadge, { backgroundColor: colors.primaryBackground }]}>
                                    <Text style={[styles.typeText, { color: colors.primary }]}>{req.type}</Text>
                                </View>
                            </View>

                            <View style={[styles.cardBody, { backgroundColor: colors.background }]}>
                                <Text style={[styles.reasonTitle, { color: colors.text }]}>Reason:</Text>
                                <Text style={[styles.reasonText, { color: colors.textSecondary }]}>{req.reason}</Text>

                                <View style={[styles.dateRow, { borderTopColor: colors.border }]}>
                                    <View style={styles.dateItem}>
                                        <Text style={[styles.dateLabel, { color: colors.textSecondary }]}>Start Date</Text>
                                        <Text style={[styles.dateValue, { color: colors.text }]}>{req.start_date}</Text>
                                    </View>
                                    <View style={[styles.dateDivider, { backgroundColor: colors.border }]} />
                                    <View style={styles.dateItem}>
                                        <Text style={[styles.dateLabel, { color: colors.textSecondary }]}>End Date</Text>
                                        <Text style={[styles.dateValue, { color: colors.text }]}>{req.end_date}</Text>
                                    </View>
                                </View>

                                {req.approval_history && req.approval_history.length > 0 && (
                                    <View style={[styles.historyContainer, { borderTopColor: colors.border }]}>
                                        <Text style={[styles.historyTitle, { color: colors.textSecondary }]}>Approval Status:</Text>
                                        {req.approval_history.map((step, idx) => (
                                            <View key={idx} style={styles.historyStep}>
                                                <Ionicons
                                                    name={idx === req.approval_history!.length - 1 ? "time-outline" : "checkmark-circle"}
                                                    size={14}
                                                    color={idx === req.approval_history!.length - 1 ? "#f59e0b" : "#10b981"}
                                                />
                                                <Text style={[styles.historyStepText, { color: colors.text }]}>{step}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                            </View>

                            {userRole !== 'CEO' && (
                                <View style={styles.cardFooter}>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, styles.rejectBtn, { borderColor: colors.error, backgroundColor: colors.card }]}
                                        onPress={() => handleResponse(req.id, 'REJECTED')}
                                        disabled={actingId !== null}
                                    >
                                        {actingId === req.id ? (
                                            <ActivityIndicator size="small" color={colors.error} />
                                        ) : (
                                            <>
                                                <Ionicons name="close-circle-outline" size={20} color={colors.error} />
                                                <Text style={[styles.rejectBtnText, { color: colors.error }]}>Reject</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.actionBtn, styles.approveBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                                        onPress={() => handleResponse(req.id, 'APPROVED')}
                                        disabled={actingId !== null}
                                    >
                                        {actingId === req.id ? (
                                            <ActivityIndicator size="small" color="#fff" />
                                        ) : (
                                            <>
                                                <Ionicons name="checkmark-circle-outline" size={20} color="#fff" />
                                                <Text style={styles.approveBtnText}>Approve</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    ))
                ) : (
                    <View style={styles.emptyContainer}>
                        <MaterialCommunityIcons name="calendar-check" size={80} color={colors.icon} />
                        <Text style={[styles.emptyTitle, { color: colors.text }]}>All Caught Up!</Text>
                        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>No pending requests to review.</Text>
                    </View>
                )}
            </ScrollView>
            <AlertComponent />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8f9fa' },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
    refreshButton: { padding: 4 },
    scrollContent: { padding: 15 },
    centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fa' },
    loadingText: { marginTop: 10, color: '#666', fontSize: 16 },
    requestCard: {
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 20,
        marginBottom: 15,
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 15,
    },
    userInfo: { flexDirection: 'row', alignItems: 'center' },
    avatar: {
        width: 45,
        height: 45,
        borderRadius: 22.5,
        backgroundColor: '#008751',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    avatarText: { color: '#fff', fontSize: 20, fontWeight: '700' },
    userName: { fontSize: 16, fontWeight: '700', color: '#1a1a1a' },
    userRole: { fontSize: 12, color: '#666', marginTop: 2 },
    typeBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    typeText: { fontSize: 11, fontWeight: '800', color: '#008751' },
    cardBody: {
        backgroundColor: '#f9fafb',
        borderRadius: 15,
        padding: 15,
        marginBottom: 20,
    },
    reasonTitle: { fontSize: 13, fontWeight: '700', color: '#444', marginBottom: 5 },
    reasonText: { fontSize: 14, color: '#666', lineHeight: 20, marginBottom: 15 },
    dateRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: '#eee',
        paddingTop: 15,
    },
    dateItem: { flex: 1, alignItems: 'center' },
    dateLabel: { fontSize: 11, color: '#999', marginBottom: 4 },
    dateValue: { fontSize: 14, fontWeight: '700', color: '#333' },
    dateDivider: { width: 1, height: 20, backgroundColor: '#eee' },
    cardFooter: {
        flexDirection: 'row',
        gap: 12,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        height: 50,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
    },
    rejectBtn: {
        borderColor: '#fee2e2',
        backgroundColor: '#fff',
    },
    rejectBtnText: { color: '#ef4444', fontWeight: '700', marginLeft: 8 },
    approveBtn: {
        backgroundColor: '#008751',
        borderColor: '#008751',
    },
    approveBtnText: { color: '#fff', fontWeight: '700', marginLeft: 8 },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: 100,
    },
    emptyTitle: { fontSize: 22, fontWeight: '800', color: '#333', marginTop: 20 },
    emptySubtitle: { fontSize: 15, color: '#999', marginTop: 8, textAlign: 'center' },
    dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#ccc', marginHorizontal: 6 },
    deptName: { fontSize: 12, color: '#008751', fontWeight: '600' },
    historyContainer: {
        marginTop: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: '#eee',
    },
    historyTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: '#666',
        marginBottom: 8,
    },
    historyStep: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 4,
    },
    historyStepText: {
        fontSize: 12,
        color: '#444',
    },
});
