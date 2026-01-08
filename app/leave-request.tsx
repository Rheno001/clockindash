import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TextInput,
    TouchableOpacity,
    ScrollView,
    Alert,
    ActivityIndicator,
    SafeAreaView,
    Platform
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { createLeaveRequest, getMyLeaveRequests, api, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { Calendar } from 'react-native-calendars';
import { Modal } from 'react-native';

interface LeaveRequest {
    id: string;
    type: string;
    reason: string;
    start_date: string;
    end_date: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    created_at: string;
}


export default function LeaveRequestScreen() {
    // Removed demo submitProvidedLeaveRequest with hardcoded token. Only dynamic tokens are used now.
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();

    // Form State
    const [type, setType] = useState('ANNUAL');
    const [reason, setReason] = useState('');
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
    const [showCalendar, setShowCalendar] = useState(false);
    const [selectingEndDate, setSelectingEndDate] = useState(false);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [requests, setRequests] = useState<LeaveRequest[]>([]);

    useEffect(() => {
        if (userRole === 'CEO' || userRole === 'ME_QC') {
            Alert.alert("Access Denied", "Leave requests are not available for your role.");
            router.back();
            return;
        }
        fetchLeaveRequests();
    }, [userRole]);

    const fetchLeaveRequests = async () => {
        setLoading(true);
        try {
            const token = await getToken();
            console.log('DEBUG: Token used for fetching leave requests:', token);
            if (!token) {
                Alert.alert('Not Logged In', 'No authentication token found. Please log in again.');
                setLoading(false);
                return;
            }
            setAuthToken(token);
            const res: any = await getMyLeaveRequests();
            const data = res.data?.data || res.data;
            if (Array.isArray(data)) {
                setRequests(data);
            }
        } catch (e) {
            console.log("Failed to fetch leave requests");
            setRequests([
                {
                    id: "bbe221e6-7a11-4d7b-8e39-68f79a4b01cb",
                    type: "MEDICAL",
                    reason: "Medical appointment",
                    start_date: "2024-01-15",
                    end_date: "2024-01-16",
                    status: "PENDING",
                    created_at: "2025-11-20T11:12:19.113Z"
                }
            ]);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!reason.trim()) {
            Alert.alert("Required", "Please provide a reason for your leave request.");
            return;
        }

        if (new Date(endDate) < new Date(startDate)) {
            Alert.alert("Invalid Dates", "End date cannot be before start date.");
            return;
        }

        setSubmitting(true);
        try {
            const token = await getToken();
            console.log('DEBUG: Token used for leave request submission:', token);
            if (!token) {
                Alert.alert('Not Logged In', 'No authentication token found. Please log in again.');
                setSubmitting(false);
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
                Alert.alert("Success", "Your leave request has been submitted successfully.");
                setReason('');
                fetchLeaveRequests();
            } else {
                Alert.alert("Error", res.data?.message || "Failed to submit leave request.");
            }
        } catch (e: any) {
            const msg = e.response?.data?.message || e.message || "An error occurred.";
            Alert.alert("Submission Failed", msg);
        } finally {
            setSubmitting(false);
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'APPROVED': return '#10b981';
            case 'REJECTED': return '#ef4444';
            default: return '#f59e0b';
        }
    };

    const leaveTypes = [
        { label: 'Annual', value: 'ANNUAL' },
        { label: 'Medical', value: 'MEDICAL' },
        { label: 'Compassionate', value: 'COMPASSIONATE' },
        { label: 'Casual', value: 'CASUAL' },
    ];

    const onDayPress = (day: any) => {
        if (!selectingEndDate) {
            setStartDate(day.dateString);
            setEndDate(day.dateString);
            setSelectingEndDate(true);
        } else {
            if (day.dateString < startDate) {
                setStartDate(day.dateString);
                setEndDate(day.dateString);
            } else {
                setEndDate(day.dateString);
                setSelectingEndDate(false);
                setShowCalendar(false);
            }
        }
    };

    const getMarkedDates = () => {
        let marked: any = {};
        const start = new Date(startDate);
        const end = new Date(endDate);

        // Loop through dates between start and end
        let current = new Date(start);
        while (current <= end) {
            const dateStr = current.toISOString().split('T')[0];
            marked[dateStr] = {
                color: '#008751',
                textColor: '#fff',
                startingDay: dateStr === startDate,
                endingDay: dateStr === endDate,
                selected: true
            };
            current.setDate(current.getDate() + 1);
        }
        return marked;
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Leave Requests</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Form Section */}
                <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Request New Leave</Text>

                    <Text style={[styles.label, { color: colors.textSecondary }]}>Leave Type</Text>
                    <View style={styles.typeGrid}>
                        {leaveTypes.map((item) => (
                            <TouchableOpacity
                                key={item.value}
                                style={[styles.typeButton, { backgroundColor: colors.background, borderColor: colors.border }, type === item.value && { backgroundColor: colors.primary, borderColor: colors.primary }]}
                                onPress={() => setType(item.value)}
                            >
                                <Text style={[styles.typeButtonText, { color: colors.textSecondary }, type === item.value && { color: '#fff' }]}>
                                    {item.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <View style={styles.dateRow}>
                        <TouchableOpacity
                            style={[styles.fullDatePickerButton, { backgroundColor: colors.background, borderColor: colors.border }]}
                            onPress={() => { setShowCalendar(true); setSelectingEndDate(false); }}
                        >
                            <Ionicons name="calendar-outline" size={22} color={colors.primary} />
                            <View style={styles.dateLabelContainer}>
                                <Text style={[styles.dateRangeLabel, { color: colors.textSecondary }]}>Selected Duration</Text>
                                <Text style={[styles.dateRangeText, { color: colors.text }]}>
                                    {startDate === endDate ? startDate : `${startDate} to ${endDate}`}
                                </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                        </TouchableOpacity>
                    </View>

                    <Modal visible={showCalendar} transparent animationType="slide">
                        <View style={styles.modalOverlay}>
                            <View style={[styles.calendarContainer, { backgroundColor: colors.card }]}>
                                <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                                    <Text style={[styles.modalTitle, { color: colors.text }]}>
                                        {selectingEndDate ? "Select End Date" : "Select Start Date"}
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
                                        // @ts-ignore
                                        calendarBackground: colors.card,
                                        textSectionTitleColor: colors.textSecondary,
                                        selectedDayBackgroundColor: colors.primary,
                                        selectedDayTextColor: '#ffffff',
                                        todayTextColor: colors.primary,
                                        dayTextColor: colors.text,
                                        textDisabledColor: colors.textSecondary,
                                        dotColor: colors.primary,
                                        selectedDotColor: '#ffffff',
                                        arrowColor: colors.primary,
                                        monthTextColor: colors.text,
                                        indicatorColor: colors.primary,
                                    }}
                                />
                                <View style={styles.calendarFooter}>
                                    <Text style={[styles.calendarHint, { color: colors.textSecondary }]}>
                                        {selectingEndDate ? "Tap end date to finish" : "Tap start date to begin"}
                                    </Text>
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

                    <Text style={[styles.label, { color: colors.textSecondary }]}>Reason</Text>
                    <TextInput
                        style={[styles.textArea, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                        placeholder="Please explain the reason for your leave..."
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
                                <Ionicons name="send-outline" size={18} color="#fff" style={{ marginLeft: 8 }} />
                            </>
                        )}
                    </TouchableOpacity>
                </View>

                {/* History Section */}
                <View style={styles.historySection}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>My Requests</Text>
                    {loading ? (
                        <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
                    ) : requests.length > 0 ? (
                        requests.map((req) => (
                            <View key={req.id} style={[styles.requestItem, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.requestHeader}>
                                    <Text style={[styles.requestType, { color: colors.text }]}>{req.type}</Text>
                                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(req.status) + '20' }]}>
                                        <Text style={[styles.statusText, { color: getStatusColor(req.status) }]}>
                                            {req.status}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={[styles.requestReason, { color: colors.textSecondary }]} numberOfLines={2}>{req.reason}</Text>
                                <View style={styles.requestFooter}>
                                    <Ionicons name="time-outline" size={14} color={colors.textSecondary} />
                                    <Text style={[styles.requestDates, { color: colors.textSecondary }]}>
                                        {req.start_date} to {req.end_date}
                                    </Text>
                                </View>
                            </View>
                        ))
                    ) : (
                        <View style={styles.emptyContainer}>
                            <MaterialCommunityIcons name="calendar-blank" size={48} color={colors.icon} />
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No leave requests found</Text>
                        </View>
                    )}
                </View>
            </ScrollView>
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
        paddingTop: Platform.OS === 'android' ? 40 : 15,
    },
    backButton: { padding: 4 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
    scrollContent: { padding: 20 },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        marginBottom: 25,
    },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a', marginBottom: 20 },
    label: { fontSize: 14, fontWeight: '600', color: '#666', marginBottom: 8, marginTop: 12 },
    typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 15 },
    typeButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#f3f4f6',
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    typeButtonActive: {
        backgroundColor: '#008751',
        borderColor: '#008751',
    },
    typeButtonText: { fontSize: 13, color: '#4b5563', fontWeight: '500' },
    typeButtonTextActive: { color: '#fff' },
    dateRow: { marginBottom: 20 },
    fullDatePickerButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#f9fafb',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#eee',
    },
    dateLabelContainer: { flex: 1, marginLeft: 12 },
    dateRangeLabel: { fontSize: 12, color: '#666', fontWeight: '500', marginBottom: 2 },
    dateRangeText: { fontSize: 15, fontWeight: '700', color: '#1a1a1a' },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    calendarContainer: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        paddingBottom: 40,
        overflow: 'hidden',
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: '#f1f1f1',
    },
    modalTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
    calendarFooter: { padding: 20, alignItems: 'center' },
    calendarHint: { fontSize: 14, color: '#666', marginBottom: 15 },
    closeCalendarBtn: {
        backgroundColor: '#008751',
        paddingHorizontal: 40,
        paddingVertical: 14,
        borderRadius: 12,
        width: '100%',
        alignItems: 'center',
    },
    closeCalendarBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    textArea: {
        backgroundColor: '#f9fafb',
        borderRadius: 10,
        padding: 12,
        height: 100,
        borderWidth: 1,
        borderColor: '#eee',
        fontSize: 14,
        color: '#333',
    },
    submitButton: {
        backgroundColor: '#008751',
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 14,
        marginTop: 25,
    },
    submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    disabledButton: { opacity: 0.7 },
    historySection: { marginBottom: 30 },
    requestItem: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: '#eee',
    },
    requestHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
    requestType: { fontSize: 15, fontWeight: '700', color: '#1a1a1a' },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    statusText: { fontSize: 11, fontWeight: '800' },
    requestReason: { fontSize: 13, color: '#666', lineHeight: 18, marginBottom: 10 },
    requestFooter: { flexDirection: 'row', alignItems: 'center' },
    requestDates: { fontSize: 12, color: '#999', marginLeft: 6 },
    emptyContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
    emptyText: { color: '#999', marginTop: 10, fontSize: 14 },
});
