import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { api, createLeaveRequest, getMyLeaveRequests, getPendingLeaveRequests, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import DropDownPicker from 'react-native-dropdown-picker';
import { SafeAreaView } from 'react-native-safe-area-context';

interface LeaveRequest {
    id: string;
    type: string;
    reason: string;
    start_date: string;
    end_date: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    created_at: string;
    user?: {
        id: string;
        name: string;
        email: string;
        role?: string;
        branch?: { name: string };
        department?: { name: string };
    };
    current_approver?: {
        name: string;
        role: string;
    };
    approval_history?: string[];
}

export default function LeaveManagementScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();

    // Form State
    const [type, setType] = useState('LEAVE');
    const [typeOpen, setTypeOpen] = useState(false);
    const [typeItems, setTypeItems] = useState([
        { label: 'Leave', value: 'LEAVE' },
        { label: 'Medical ', value: 'MEDICAL' },
        { label: 'Work Related', value: 'WORK' },
        { label: 'Education', value: 'EDUCATION' },
        { label: 'Vacation', value: 'VACATION' },
        { label: 'MATERNITY', value: 'MATERNITY' },
        { label: 'PATERNITY', value: 'PATERNITY' },
        { label: 'OTHERS', value: 'OTHERS' },
    ]);
    const [reason, setReason] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [showCalendar, setShowCalendar] = useState(false);
    const [activeDateMode, setActiveDateMode] = useState<'START' | 'END'>('START');
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [responding, setResponding] = useState(false);

    // Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState<AlertType>("info");
    const [onAlertConfirm, setOnAlertConfirm] = useState<(() => void) | undefined>(undefined);

    const showAlert = (title: string, message: string, type: AlertType = "info", onConfirm?: () => void) => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertType(type);
        setOnAlertConfirm(() => onConfirm);
        setAlertVisible(true);
    };

    // Data State
    const [myRequests, setMyRequests] = useState<LeaveRequest[]>([]);
    const [pendingApprovals, setPendingApprovals] = useState<LeaveRequest[]>([]);
    const [activeTab, setActiveTab] = useState<'my-requests' | 'approvals'>('my-requests');

    // Modal State
    const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
    const [showDetailModal, setShowDetailModal] = useState(false);
    const [showResponseModal, setShowResponseModal] = useState(false);
    const [responseComment, setResponseComment] = useState('');

    const isApprover = userRole && ['ME_QC', 'DEPARTMENT_HEAD', 'HOD', 'ADMIN'].includes(userRole);

    useEffect(() => {
        fetchData();
    }, [userRole, activeTab]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const token = await getToken();
            if (!token) {
                showAlert('Not Logged In', 'Please log in again.', 'error');
                return;
            }
            setAuthToken(token);

            if (activeTab === 'my-requests') {
                const res: any = await getMyLeaveRequests({ limit: 50 });
                const data = res.data?.data || res.data || [];
                setMyRequests(Array.isArray(data) ? data : []);
            } else if (activeTab === 'approvals' && isApprover) {
                const res: any = await getPendingLeaveRequests();
                const data = res.data?.data || res.data || [];
                setPendingApprovals(Array.isArray(data) ? data : []);
            }
        } catch (e) {
            console.error("Failed to fetch leave requests:", e);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!reason.trim()) {
            showAlert("Required", "Please provide a reason for your request.", "warning");
            return;
        }

        if (new Date(endDate) < new Date(startDate)) {
            showAlert("Invalid Dates", "End date cannot be before start date.", "warning");
            return;
        }

        setSubmitting(true);
        try {
            const token = await getToken();
            if (!token) {
                showAlert('Not Logged In', 'Please log in again.', 'error');
                return;
            }
            setAuthToken(token);

            const payload = {
                type,
                reason: reason.trim(),
                start_date: startDate,
                end_date: endDate
            };

            const res: any = await createLeaveRequest(payload);

            if (res.data?.status === 'success') {
                showAlert("Success", "Your leave request has been submitted successfully.", "success");
                setReason('');
                setType('LEAVE');
                fetchData();
            } else {
                showAlert("Error", res.data?.message || "Failed to submit request.", "error");
            }
        } catch (e: any) {
            const msg = e.response?.data?.message || e.message || "An error occurred.";
            showAlert("Submission Failed", msg, "error");
        } finally {
            setSubmitting(false);
        }
    };

    const handleRespond = async (action: 'APPROVE' | 'REJECT') => {
        if (!selectedRequest) return;

        setResponding(true);
        try {
            const token = await getToken();
            if (!token) {
                showAlert('Not Logged In', 'Please log in again.', 'error');
                return;
            }

            const response = await api.post(
                `/api/leave/${selectedRequest.id}/respond`,
                { action },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (response.data?.status === 'success') {
                showAlert(
                    "Success",
                    action === 'APPROVE'
                        ? "Leave request approved successfully."
                        : "Leave request rejected.",
                    "success"
                );
                setShowResponseModal(false);
                setShowDetailModal(false);
                setSelectedRequest(null);
                fetchData();
            } else {
                showAlert("Error", response.data?.message || "Failed to respond to request.", "error");
            }
        } catch (e: any) {
            showAlert("Response Failed", e.response?.data?.message || e.message || "An error occurred.", "error");
        } finally {
            setResponding(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'APPROVED': return colors.success || '#10b981';
            case 'REJECTED': return colors.error || '#ef4444';
            default: return colors.warning || '#f59e0b';
        }
    };

    const permissionTypes = [
        { label: 'Leave', value: 'LEAVE', icon: 'walk-outline' },
        { label: 'Medical / Sick', value: 'MEDICAL', icon: 'medical-outline' },
        { label: 'Work Related', value: 'WORK', icon: 'briefcase-outline' },
        { label: 'Education', value: 'EDUCATION', icon: 'school-outline' },
        { label: 'Vacation', value: 'VACATION', icon: 'airplane-outline' },
        { label: 'MATERNITY', value: 'MATERNITY', icon: 'woman-outline' },
        { label: 'PATERNITY', value: 'PATERNITY', icon: 'man-outline' },
        { label: 'OTHERS', value: 'OTHERS', icon: 'ellipsis-horizontal-circle-outline' },
    ];

    const handleViewDetail = (req: LeaveRequest) => {
        setSelectedRequest(req);
        setShowDetailModal(true);
    };

    const onDayPress = (day: any) => {
        if (activeDateMode === 'START') {
            setStartDate(day.dateString);
            if (endDate < day.dateString) {
                setEndDate(day.dateString);
            }
            setShowCalendar(false);
        } else {
            if (day.dateString < startDate) {
                showAlert("Invalid Date", "End date cannot be before start date.", "warning");
                return;
            }
            setEndDate(day.dateString);
            setShowCalendar(false);
        }
    };

    const getMarkedDates = () => {
        let marked: any = {};
        const start = new Date(startDate);
        const end = new Date(endDate);

        let current = new Date(start);
        while (current <= end) {
            const dateStr = current.toISOString().split('T')[0];
            marked[dateStr] = {
                color: colors.primary,
                textColor: '#fff',
                startingDay: dateStr === startDate,
                endingDay: dateStr === endDate,
                selected: true
            };
            current.setDate(current.getDate() + 1);
        }
        return marked;
    };

    const calculateDays = (start: string, end: string) => {
        const startD = new Date(start);
        const endD = new Date(end);
        return Math.ceil((endD.getTime() - startD.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    };

    const currentRequests = activeTab === 'my-requests' ? myRequests : pendingApprovals;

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
                <Text style={[styles.headerTitle, { color: colors.text }]}>Permission Management</Text>
                <TouchableOpacity onPress={fetchData}>
                    <Ionicons name="refresh" size={24} color={colors.primary} />
                </TouchableOpacity>
            </View>

            {/* Tabs */}
            {isApprover && (
                <View style={[styles.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity
                        onPress={() => setActiveTab('my-requests')}
                        style={[styles.tabItem, activeTab === 'my-requests' && { borderBottomColor: colors.primary }]}
                    >
                        <Ionicons name="document-text" size={20} color={activeTab === 'my-requests' ? colors.primary : colors.textSecondary} />
                        <Text style={[styles.tabText, { color: activeTab === 'my-requests' ? colors.primary : colors.textSecondary }]}>
                            My Requests
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => setActiveTab('approvals')}
                        style={[styles.tabItem, activeTab === 'approvals' && { borderBottomColor: colors.primary }]}
                    >
                        <Ionicons name="checkmark-done" size={20} color={activeTab === 'approvals' ? colors.primary : colors.textSecondary} />
                        <Text style={[styles.tabText, { color: activeTab === 'approvals' ? colors.primary : colors.textSecondary }]}>
                            Pending Approvals
                        </Text>
                    </TouchableOpacity>
                </View>
            )}

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                {activeTab === 'my-requests' && (
                    <>
                        {/* Form Section */}
                        <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>New Request</Text>

                            <Text style={[styles.label, { color: colors.textSecondary }]}>Request Type</Text>
                            <View style={[styles.typeGrid, { zIndex: 2000, marginBottom: 20 }]}>
                                <DropDownPicker
                                    open={typeOpen}
                                    value={type}
                                    items={typeItems}
                                    setOpen={setTypeOpen}
                                    setValue={setType}
                                    setItems={setTypeItems}
                                    theme={actualTheme === 'dark' ? 'DARK' : 'LIGHT'}
                                    listMode="SCROLLVIEW"
                                    scrollViewProps={{
                                        nestedScrollEnabled: true,
                                    }}
                                    style={{
                                        backgroundColor: colors.background,
                                        borderColor: colors.border,
                                        borderRadius: 16
                                    }}
                                    textStyle={{
                                        color: colors.text,
                                        fontSize: 15
                                    }}
                                    labelStyle={{
                                        fontWeight: '600'
                                    }}
                                    dropDownContainerStyle={{
                                        backgroundColor: colors.card,
                                        borderColor: colors.border,
                                        height: 200, // Fixed height for scrolling
                                    }}
                                    placeholder="Select Request Type"
                                />
                            </View>

                            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 15 }}>
                                <TouchableOpacity
                                    style={{
                                        flex: 1,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: 16,
                                        borderRadius: 16,
                                        borderWidth: 1,
                                        backgroundColor: colors.background,
                                        borderColor: colors.border
                                    }}
                                    onPress={() => { setActiveDateMode('START'); setShowCalendar(true); }}
                                >
                                    <View>
                                        <Text style={[styles.dateRangeLabel, { color: colors.textSecondary }]}>Start Date</Text>
                                        <Text style={[styles.dateRangeText, { color: colors.text }]}>{startDate}</Text>
                                    </View>
                                    <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={{
                                        flex: 1,
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        padding: 16,
                                        borderRadius: 16,
                                        borderWidth: 1,
                                        backgroundColor: colors.background,
                                        borderColor: colors.border
                                    }}
                                    onPress={() => { setActiveDateMode('END'); setShowCalendar(true); }}
                                >
                                    <View>
                                        <Text style={[styles.dateRangeLabel, { color: colors.textSecondary }]}>End Date</Text>
                                        <Text style={[styles.dateRangeText, { color: colors.text }]}>{endDate}</Text>
                                    </View>
                                    <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                                </TouchableOpacity>
                            </View>

                            <Modal visible={showCalendar} transparent statusBarTranslucent={true} animationType="fade">
                                <View style={styles.modalOverlay}>
                                    <View style={[styles.calendarContainer, { backgroundColor: colors.card }]}>
                                        <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                                            <Text style={[styles.modalTitle, { color: colors.text }]}>
                                                {activeDateMode === 'END' ? "Select End Date" : "Select Start Date"}
                                            </Text>
                                            <TouchableOpacity onPress={() => setShowCalendar(false)}>
                                                <Ionicons name="close" size={24} color={colors.text} />
                                            </TouchableOpacity>
                                        </View>
                                        <Calendar
                                            current={startDate}
                                            onDayPress={onDayPress}
                                            markingType={'period'}
                                            markedDates={getMarkedDates()}
                                            theme={{
                                                calendarBackground: colors.card,
                                                textSectionTitleColor: colors.textSecondary,
                                                selectedDayBackgroundColor: colors.primary,
                                                selectedDayTextColor: '#ffffff',
                                                todayTextColor: colors.primary,
                                                dayTextColor: colors.text,
                                                textDisabledColor: actualTheme === 'dark' ? '#444' : '#ccc',
                                                dotColor: colors.primary,
                                                selectedDotColor: '#ffffff',
                                                arrowColor: colors.primary,
                                                monthTextColor: colors.text,
                                                indicatorColor: colors.primary,
                                            }}
                                        />
                                        <View style={styles.calendarFooter}>
                                            <TouchableOpacity
                                                style={[styles.closeCalendarBtn, { backgroundColor: colors.primary }]}
                                                onPress={() => setShowCalendar(false)}
                                            >
                                                <Text style={styles.closeCalendarBtnText}>Confirm Dates</Text>
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            </Modal>

                            <Text style={[styles.label, { color: colors.textSecondary }]}>Justification / Reason</Text>
                            <TextInput
                                style={[styles.textArea, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                placeholder="State your reason clearly..."
                                multiline
                                numberOfLines={4}
                                value={reason}
                                onChangeText={setReason}
                                textAlignVertical="top"
                                placeholderTextColor={colors.textSecondary}
                            />

                            <TouchableOpacity
                                style={[styles.submitButton, { backgroundColor: colors.primary }, submitting && styles.disabledButton]}
                                onPress={handleSubmit}
                                disabled={submitting}
                            >
                                {submitting ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <>
                                        <Text style={styles.submitButtonText}>Submit Request</Text>
                                        <Ionicons name="send" size={18} color="#fff" style={{ marginLeft: 8 }} />
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </>
                )}

                {/* Requests List */}
                <View style={styles.historySection}>
                    <View style={styles.historyHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 0 }]}>
                            {activeTab === 'my-requests' ? 'My Requests' : 'Pending Approvals'}
                        </Text>
                        <View style={[styles.countBadge, { backgroundColor: colors.primaryBackground }]}>
                            <Text style={[styles.countText, { color: colors.primary }]}>{currentRequests.length}</Text>
                        </View>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
                    ) : currentRequests.length > 0 ? (
                        currentRequests.map((req) => (
                            <TouchableOpacity
                                key={req.id}
                                style={[styles.requestItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                                onPress={() => handleViewDetail(req)}
                                activeOpacity={0.7}
                            >
                                <View style={styles.requestHeader}>
                                    <View style={styles.typeTag}>
                                        <Ionicons
                                            name={permissionTypes.find(t => t.value === req.type)?.icon as any || 'document-text-outline'}
                                            size={14}
                                            color={colors.primary}
                                        />
                                        <Text style={[styles.requestType, { color: colors.text }]}>
                                            {permissionTypes.find(t => t.value === req.type)?.label || req.type}
                                        </Text>
                                    </View>
                                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(req.status) + '15' }]}>
                                        <Text style={[styles.statusText, { color: getStatusColor(req.status) }]}>
                                            {req.status}
                                        </Text>
                                    </View>
                                </View>

                                {activeTab === 'approvals' && req.user && (
                                    <View style={[styles.requesterInfo, { backgroundColor: colors.background }]}>
                                        <Ionicons name="person" size={14} color={colors.textSecondary} />
                                        <Text style={[styles.requesterText, { color: colors.text }]}>
                                            {req.user.name} • {req.user.role || 'Staff'}
                                        </Text>
                                    </View>
                                )}

                                <Text style={[styles.requestReason, { color: colors.textSecondary }]} numberOfLines={1}>{req.reason}</Text>
                                <View style={styles.requestFooter}>
                                    <View style={styles.dateInfo}>
                                        <Ionicons name="calendar-outline" size={12} color={colors.textSecondary} />
                                        <Text style={[styles.requestDates, { color: colors.textSecondary }]}>
                                            {req.start_date} - {req.end_date} ({calculateDays(req.start_date, req.end_date)} days)
                                        </Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={16} color={colors.icon} />
                                </View>
                            </TouchableOpacity>
                        ))
                    ) : (
                        <View style={styles.emptyContainer}>
                            <View style={[styles.emptyIconBox, { backgroundColor: colors.border }]}>
                                <MaterialCommunityIcons name="calendar-blank" size={32} color={colors.textSecondary} />
                            </View>
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                                {activeTab === 'my-requests' ? 'No request history found' : 'No pending approvals'}
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* Request Detail Modal */}
            <Modal visible={showDetailModal} transparent statusBarTranslucent={true} animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={[styles.detailContainer, { backgroundColor: colors.card }]}>
                        <View style={styles.detailHeader}>
                            <Text style={[styles.detailTitle, { color: colors.text }]}>Permission Request Details</Text>
                            <TouchableOpacity onPress={() => setShowDetailModal(false)}>
                                <Ionicons name="close-circle" size={28} color={colors.icon} />
                            </TouchableOpacity>
                        </View>

                        {selectedRequest && (
                            <ScrollView style={styles.detailBody} showsVerticalScrollIndicator={false}>
                                <View style={styles.detailRow}>
                                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Status</Text>
                                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(selectedRequest.status) + '15' }]}>
                                        <Text style={[styles.statusText, { color: getStatusColor(selectedRequest.status) }]}>
                                            {selectedRequest.status}
                                        </Text>
                                    </View>
                                </View>

                                {selectedRequest.user && (
                                    <>
                                        <View style={[styles.userInfoBox, { backgroundColor: colors.background }]}>
                                            <Text style={[styles.detailLabel, { color: colors.textSecondary, marginBottom: 8 }]}>Requester Information</Text>
                                            <View style={styles.userInfoRow}>
                                                <Ionicons name="person-circle" size={20} color={colors.primary} />
                                                <View style={{ flex: 1, marginLeft: 10 }}>
                                                    <Text style={[styles.userName, { color: colors.text }]}>{selectedRequest.user.name}</Text>
                                                    <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{selectedRequest.user.email}</Text>
                                                    {selectedRequest.user.role && (
                                                        <Text style={[styles.userRole, { color: colors.primary }]}>{selectedRequest.user.role}</Text>
                                                    )}
                                                </View>
                                            </View>
                                            {(selectedRequest.user.branch || selectedRequest.user.department) && (
                                                <View style={styles.userMetaRow}>
                                                    {selectedRequest.user.branch && (
                                                        <View style={styles.userMetaItem}>
                                                            <Ionicons name="business" size={12} color={colors.textSecondary} />
                                                            <Text style={[styles.userMetaText, { color: colors.textSecondary }]}>
                                                                {selectedRequest.user.branch.name}
                                                            </Text>
                                                        </View>
                                                    )}
                                                    {selectedRequest.user.department && (
                                                        <View style={styles.userMetaItem}>
                                                            <Ionicons name="briefcase" size={12} color={colors.textSecondary} />
                                                            <Text style={[styles.userMetaText, { color: colors.textSecondary }]}>
                                                                {selectedRequest.user.department.name}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </View>
                                            )}
                                        </View>
                                    </>
                                )}

                                <View style={styles.detailRow}>
                                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Category</Text>
                                    <Text style={[styles.detailValue, { color: colors.text }]}>
                                        {permissionTypes.find(t => t.value === selectedRequest.type)?.label || selectedRequest.type}
                                    </Text>
                                </View>

                                <View style={styles.detailRow}>
                                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Duration</Text>
                                    <Text style={[styles.detailValue, { color: colors.text }]}>
                                        {calculateDays(selectedRequest.start_date, selectedRequest.end_date)} days
                                    </Text>
                                </View>

                                <View style={styles.detailRow}>
                                    <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Period</Text>
                                    <Text style={[styles.detailValue, { color: colors.text }]}>
                                        {selectedRequest.start_date} to {selectedRequest.end_date}
                                    </Text>
                                </View>

                                <View style={styles.detailDivider} />

                                <Text style={[styles.detailLabel, { color: colors.textSecondary, marginBottom: 8 }]}>Reason for Request</Text>
                                <View style={[styles.reasonBox, { backgroundColor: colors.background }]}>
                                    <Text style={[styles.reasonFullText, { color: colors.text }]}>
                                        {selectedRequest.reason}
                                    </Text>
                                </View>

                                {selectedRequest.approval_history && selectedRequest.approval_history.length > 0 && (
                                    <>
                                        <Text style={[styles.detailLabel, { color: colors.textSecondary, marginBottom: 8 }]}>Approval History</Text>
                                        <View style={[styles.historyBox, { backgroundColor: colors.background }]}>
                                            {selectedRequest.approval_history.map((entry, idx) => (
                                                <Text key={idx} style={[styles.historyEntry, { color: colors.text }]}>
                                                    • {entry}
                                                </Text>
                                            ))}
                                        </View>
                                    </>
                                )}

                                <Text style={[styles.detailHint, { color: colors.textSecondary }]}>
                                    Submitted on {new Date(selectedRequest.created_at).toLocaleDateString()}
                                </Text>

                                {/* Action Buttons for Approvers */}
                                {isApprover && selectedRequest.status === 'PENDING' && activeTab === 'approvals' && (
                                    <View style={styles.actionButtons}>
                                        <TouchableOpacity
                                            style={[styles.actionButton, { backgroundColor: '#10b981' }]}
                                            onPress={() => {
                                                setShowDetailModal(false);
                                                setShowResponseModal(true);
                                            }}
                                        >
                                            <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                            <Text style={styles.actionButtonText}>Approve</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.actionButton, { backgroundColor: '#ef4444' }]}
                                            onPress={() => {
                                                setShowDetailModal(false);
                                                setShowResponseModal(true);
                                            }}
                                        >
                                            <Ionicons name="close-circle" size={20} color="#fff" />
                                            <Text style={styles.actionButtonText}>Reject</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {!isApprover || selectedRequest.status !== 'PENDING' || activeTab !== 'approvals' ? (
                                    <TouchableOpacity
                                        style={[styles.modalActionBtn, { backgroundColor: colors.primary }]}
                                        onPress={() => setShowDetailModal(false)}
                                    >
                                        <Text style={styles.modalActionText}>Close</Text>
                                    </TouchableOpacity>
                                ) : null}
                            </ScrollView>
                        )}
                    </View>
                </View>
            </Modal>

            {/* Response Modal */}
            <Modal visible={showResponseModal} transparent statusBarTranslucent={true} animationType="slide">
                <View style={styles.modalOverlay}>
                    <View style={[styles.responseContainer, { backgroundColor: colors.card }]}>
                        <View style={styles.detailHeader}>
                            <Text style={[styles.detailTitle, { color: colors.text }]}>Respond to Permission Request</Text>
                            <TouchableOpacity onPress={() => {
                                setShowResponseModal(false);
                                setResponseComment('');
                            }}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {selectedRequest && (
                            <View style={styles.detailBody}>
                                <Text style={[styles.label, { color: colors.text, marginBottom: 10 }]}>
                                    {selectedRequest.user?.name || 'Staff'} - {permissionTypes.find(t => t.value === selectedRequest.type)?.label}
                                </Text>
                                <Text style={[styles.detailHint, { color: colors.textSecondary, marginBottom: 20 }]}>
                                    {selectedRequest.start_date} to {selectedRequest.end_date} ({calculateDays(selectedRequest.start_date, selectedRequest.end_date)} days)
                                </Text>

                                <View style={styles.actionButtons}>
                                    <TouchableOpacity
                                        style={[styles.actionButton, { backgroundColor: '#10b981' }]}
                                        onPress={() => handleRespond('APPROVE')}
                                        disabled={responding}
                                    >
                                        {responding ? <ActivityIndicator color="#fff" /> : (
                                            <>
                                                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                                <Text style={styles.actionButtonText}>Approve</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionButton, { backgroundColor: '#ef4444' }]}
                                        onPress={() => handleRespond('REJECT')}
                                        disabled={responding}
                                    >
                                        {responding ? <ActivityIndicator color="#fff" /> : (
                                            <>
                                                <Ionicons name="close-circle" size={20} color="#fff" />
                                                <Text style={styles.actionButtonText}>Reject</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>
            <CustomAlert
                visible={alertVisible}
                title={alertTitle}
                message={alertMessage}
                type={alertType}
                onClose={() => setAlertVisible(false)}
                buttons={[
                    {
                        text: "OK",
                        onPress: () => {
                            if (onAlertConfirm) onAlertConfirm();
                        },
                        style: "default"
                    }
                ]}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: '700' },

    tabBar: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1 },
    tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, gap: 8, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabText: { fontSize: 15, fontWeight: '600' },

    scrollContent: { padding: 20 },
    card: {
        borderRadius: 20,
        padding: 20,
        elevation: 4,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
        marginBottom: 25,
    },
    sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 20 },
    label: { fontSize: 13, fontWeight: '700', marginBottom: 10, marginTop: 15, textTransform: 'uppercase', letterSpacing: 0.5 },
    typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 15 },
    typeButton: {
        width: '48%',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 14,
        borderRadius: 16,
        borderWidth: 1,
        justifyContent: 'center',
    },
    typeButtonText: { fontSize: 13, fontWeight: '500' },
    dateRow: { marginBottom: 15 },
    fullDatePickerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
    },
    dateLabelContainer: { flex: 1, marginLeft: 12 },
    dateRangeLabel: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
    dateRangeText: { fontSize: 15, fontWeight: '700' },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    calendarContainer: {
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        paddingBottom: 40,
        overflow: 'hidden',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 24,
        borderBottomWidth: 1,
    },
    modalTitle: { fontSize: 18, fontWeight: '800' },
    calendarFooter: { padding: 24, alignItems: 'center' },
    closeCalendarBtn: {
        paddingVertical: 16,
        borderRadius: 16,
        width: '100%',
        alignItems: 'center',
    },
    closeCalendarBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    textArea: {
        borderRadius: 16,
        padding: 16,
        height: 120,
        borderWidth: 1,
        fontSize: 15,
        lineHeight: 22,
    },
    submitButton: {
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
        marginTop: 25,
        elevation: 2,
    },
    submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    disabledButton: { opacity: 0.6 },
    historySection: { marginBottom: 30 },
    historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    countBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    countText: { fontWeight: 'bold', fontSize: 12 },
    requestItem: {
        borderRadius: 18,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        elevation: 1,
    },
    requestHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    typeTag: { flexDirection: 'row', alignItems: 'center' },
    requestType: { fontSize: 14, fontWeight: '700', marginLeft: 6 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    statusText: { fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
    requesterInfo: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, borderRadius: 8, marginBottom: 8 },
    requesterText: { fontSize: 13, fontWeight: '600' },
    requestReason: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
    requestFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    dateInfo: { flexDirection: 'row', alignItems: 'center' },
    requestDates: { fontSize: 12, fontWeight: '500', marginLeft: 5 },
    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 60 },
    emptyIconBox: { width: 64, height: 64, borderRadius: 32, justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
    emptyText: { fontSize: 14, fontWeight: '500' },

    // Detail Modal Styles
    detailContainer: {
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        paddingBottom: 40,
        maxHeight: '85%',
    },
    responseContainer: {
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        paddingBottom: 40,
        minHeight: '40%',
    },
    detailHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 24,
    },
    detailTitle: { fontSize: 22, fontWeight: '800' },
    detailBody: { paddingHorizontal: 24 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20, alignItems: 'center' },
    detailLabel: { fontSize: 14, fontWeight: '600' },
    detailValue: { fontSize: 16, fontWeight: '700' },
    detailDivider: { height: 1, backgroundColor: '#eee', marginBottom: 20, opacity: 0.5 },
    reasonBox: { padding: 16, borderRadius: 16, marginBottom: 20 },
    reasonFullText: { fontSize: 15, lineHeight: 24 },
    historyBox: { padding: 16, borderRadius: 16, marginBottom: 20 },
    historyEntry: { fontSize: 14, lineHeight: 22, marginBottom: 4 },
    detailHint: { fontSize: 12, fontStyle: 'italic', marginBottom: 30, textAlign: 'center' },
    modalActionBtn: { paddingVertical: 16, borderRadius: 16, alignItems: 'center' },
    modalActionText: { color: '#fff', fontSize: 16, fontWeight: '700' },

    userInfoBox: { padding: 16, borderRadius: 16, marginBottom: 20 },
    userInfoRow: { flexDirection: 'row', alignItems: 'center' },
    userName: { fontSize: 16, fontWeight: '700', marginBottom: 2 },
    userEmail: { fontSize: 13, marginBottom: 4 },
    userRole: { fontSize: 12, fontWeight: '600' },
    userMetaRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
    userMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    userMetaText: { fontSize: 12 },

    actionButtons: { flexDirection: 'row', gap: 10, marginTop: 20 },
    actionButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, borderRadius: 12 },
    actionButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});
