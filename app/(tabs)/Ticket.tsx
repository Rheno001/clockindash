import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getAllTickets, getCurrentUser, respondToTicket, setAuthToken } from '@/services/api';
import { getToken, getUserId, getUserRole } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function getPriorityColor(priority: string | undefined | null) {
    switch (priority?.toLowerCase()) {
        case 'high': return '#ef4444';
        case 'medium': return '#f59e0b';
        case 'low': return '#10b981';
        default: return '#6b7280';
    }
}

function getPriorityGradient(priority: string | undefined | null): [string, string] {
    switch (priority?.toLowerCase()) {
        case 'high': return ['#ef4444', '#dc2626'];
        case 'medium': return ['#f59e0b', '#d97706'];
        case 'low': return ['#10b981', '#059669'];
        default: return ['#6b7280', '#4b5563'];
    }
}

function getStatusColor(status: string | undefined | null) {
    switch (status?.toUpperCase()) {
        case 'OPEN': return '#3b82f6';
        case 'IN_PROGRESS': return '#f59e0b';
        case 'RESOLVED': return '#10b981';
        case 'CLOSED': return '#6b7280';
        case 'ACKNOWLEDGED': return '#8b5cf6';
        case 'CONTESTED': return '#ef4444';
        default: return '#6b7280';
    }
}

function getStatusIcon(status: string | undefined | null) {
    switch (status?.toUpperCase()) {
        case 'OPEN': return 'alert-circle';
        case 'IN_PROGRESS': return 'time';
        case 'RESOLVED': return 'checkmark-circle';
        case 'CLOSED': return 'close-circle';
        case 'ACKNOWLEDGED': return 'checkmark-done-circle';
        case 'CONTESTED': return 'warning';
        default: return 'help-circle';
    }
}

export default function TicketScreen() {
    const router = useRouter();
    const { isAuthenticated, userRole } = useAuth();
    const { colors, actualTheme } = useTheme();
    const [tickets, setTickets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [contestModalVisible, setContestModalVisible] = useState(false);
    const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
    const [contestReason, setContestReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [selectedTicket, setSelectedTicket] = useState<any>(null);
    const [detailModalVisible, setDetailModalVisible] = useState(false);
    const [filterStatus, setFilterStatus] = useState<string>('ALL');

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

    const fetchTickets = async () => {
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }

        try {
            const token = await getToken();
            const role = await getUserRole();
            const userId = await getUserId();

            let currentUser: any = null;
            try {
                const userRes = await getCurrentUser();
                currentUser = userRes.data?.data || userRes.data;
            } catch (e) {
                // Silent fail
            }

            if (!token) {
                triggerAlert("Not Authenticated", "Please log in to see your tickets.", "error");
                setLoading(false);
                return;
            }
            setAuthToken(token);
            const res = await getAllTickets();
            const ticketData = res.data;
            const ticketList = Array.isArray(ticketData) ? ticketData : (ticketData.data || []);

            let filteredTickets = ticketList;
            if (role === 'CEO' || role === 'ME_QC') {
                filteredTickets = ticketList.filter((t: any) =>
                    t.issuer_id === userId ||
                    t.issuer?.id === userId ||
                    (currentUser && (t.issuer?.email === currentUser.email || t.issuer_name === currentUser.name))
                );
            } else {
                filteredTickets = ticketList.filter((t: any) => {
                    const isMatchedById = t.target_user_id === userId || t.target_user?.id === userId;
                    const isMatchedByEmail = currentUser?.email && (t.target_user?.email === currentUser.email || t.target_email === currentUser.email);
                    const isMatchedByName = currentUser?.name && (t.target_user?.name === currentUser.name || t.target_name === currentUser.name || t.assigned_to_name === currentUser.name);

                    return isMatchedById || isMatchedByEmail || isMatchedByName;
                });
            }

            const formattedTickets = filteredTickets.map((ticket: any) => ({
                ...ticket,
                priority: ticket.priority || (ticket.severity >= 8 ? 'high' : ticket.severity >= 4 ? 'medium' : 'low'),
                status: ticket.status || 'OPEN',
                target_name: ticket.target_user?.name || ticket.target_user?.email || ticket.assigned_to_name || 'Staff Member'
            }));

            setTickets(formattedTickets);
        } catch (error: any) {
            console.error("Failed to fetch tickets:", error);
            if (error.response?.status === 404) {
                setTickets([]);
            } else {
                Alert.alert("Error", "Could not load your tickets. Please try again later.");
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useFocusEffect(
        useCallback(() => {
            setLoading(true);
            fetchTickets();
        }, [isAuthenticated])
    );

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        fetchTickets();
    }, [isAuthenticated]);

    const handleRespond = async (ticketId: string, status: 'ACKNOWLEDGED' | 'CONTESTED' | 'RESOLVED' | 'VOIDED', reason?: string) => {
        console.log(`[Ticket] handleRespond called - ticketId: ${ticketId}, status: ${status}`);
        setIsSubmitting(true);
        try {
            const token = await getToken();
            if (!token) {
                console.log('[Ticket] No token found');
                Alert.alert("Error", "You are not authenticated. Please log in again.");
                return;
            }
            setAuthToken(token);

            console.log(`[Ticket] Calling respondToTicket API with action for status: ${status}`);
            await respondToTicket(ticketId, { status, contest_note: reason });
            console.log('[Ticket] respondToTicket API call successful');

            triggerAlert("Success", `Ticket ${status.toLowerCase().replace('_', ' ')} successfully.`, "success");
            setContestModalVisible(false);
            setContestReason('');
            fetchTickets();
        } catch (error: any) {
            console.error("[Ticket] Failed to respond to ticket:", error);
            console.error("[Ticket] Error response:", error.response?.data);
            console.error("[Ticket] Error status:", error.response?.status);

            const errorMessage = error.response?.data?.message
                || error.response?.data?.error
                || error.message
                || "Failed to submit your response.";
            triggerAlert("Error", errorMessage, "error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const openTicketDetail = (ticket: any) => {
        setSelectedTicket(ticket);
        setDetailModalVisible(true);
    };

    const getFilteredTickets = () => {
        if (filterStatus === 'ALL') return tickets;
        return tickets.filter(t => t.status?.toUpperCase() === filterStatus);
    };

    const filteredTickets = getFilteredTickets();

    const statusCounts = {
        ALL: tickets.length,
        OPEN: tickets.filter(t => t.status === 'OPEN').length,
        ACKNOWLEDGED: tickets.filter(t => t.status === 'ACKNOWLEDGED').length,
        CONTESTED: tickets.filter(t => t.status === 'CONTESTED').length,
        RESOLVED: tickets.filter(t => t.status === 'RESOLVED').length,
    };

    if (loading) {
        return (
            <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading your tickets...</Text>
            </View>
        );
    }

    if (!isAuthenticated) {
        return (
            <View style={[styles.emptyState, { backgroundColor: colors.background }]}>
                <View style={[styles.emptyIconCircle, { backgroundColor: colors.primary + '20' }]}>
                    <Ionicons name="log-in-outline" size={48} color={colors.primary} />
                </View>
                <Text style={[styles.emptyStateText, { color: colors.text }]}>Please Log In</Text>
                <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>Log in to view your assigned tickets.</Text>
                <TouchableOpacity style={[styles.loginButton, { backgroundColor: colors.primary }]} onPress={() => router.push('/Login')}>
                    <Text style={styles.loginButtonText}>Go to Login</Text>
                </TouchableOpacity>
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

            {/* Enhanced Header with Gradient */}
            <View style={styles.headerContainer}>
                <View style={[styles.header, { backgroundColor: colors.card }]}>
                    <View style={styles.headerContent}>
                        <View style={styles.headerTextContainer}>
                            <Text style={[styles.headerTitle, { color: colors.text }]}>
                                {['CEO', 'ME_QC'].includes(userRole || '') ? '📋 Issued Tickets' : '🎫 My Tickets'}
                            </Text>
                            <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                                {['CEO', 'ME_QC'].includes(userRole || '')
                                    ? `${tickets.length} ticket${tickets.length !== 1 ? 's' : ''} issued`
                                    : `${tickets.length} ticket${tickets.length !== 1 ? 's' : ''} assigned`}
                            </Text>
                        </View>
                        <TouchableOpacity
                            style={[styles.refreshButton, { backgroundColor: colors.primary + '20' }]}
                            onPress={onRefresh}
                        >
                            <Ionicons name="refresh" size={20} color={colors.primary} />
                        </TouchableOpacity>
                    </View>

                    {/* Filter Tabs */}
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.filterContainer}
                        contentContainerStyle={styles.filterContent}
                    >
                        {['ALL', 'OPEN', 'ACKNOWLEDGED', 'CONTESTED', 'RESOLVED'].map((status) => (
                            <TouchableOpacity
                                key={status}
                                style={[
                                    styles.filterTab,
                                    {
                                        backgroundColor: filterStatus === status ? colors.primary : colors.background,
                                        borderColor: filterStatus === status ? colors.primary : colors.border
                                    }
                                ]}
                                onPress={() => setFilterStatus(status)}
                            >
                                <Text style={[
                                    styles.filterTabText,
                                    { color: filterStatus === status ? '#fff' : colors.textSecondary }
                                ]}>
                                    {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
                                </Text>
                                <View style={[
                                    styles.filterBadge,
                                    { backgroundColor: filterStatus === status ? '#fff' : colors.primary + '20' }
                                ]}>
                                    <Text style={[
                                        styles.filterBadgeText,
                                        { color: filterStatus === status ? colors.primary : colors.primary }
                                    ]}>
                                        {statusCounts[status as keyof typeof statusCounts]}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            </View>
            <AlertComponent />
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
            >
                {filteredTickets.length > 0 ? (
                    filteredTickets.map((ticket, index) => (
                        <TouchableOpacity
                            key={ticket.id || index}
                            style={[styles.ticketCard, { backgroundColor: colors.card, shadowColor: colors.text }]}
                            onPress={() => openTicketDetail(ticket)}
                            activeOpacity={0.7}
                        >
                            {/* Priority Indicator Strip */}
                            <View style={[styles.priorityStrip, { backgroundColor: getPriorityColor(ticket.priority) }]} />

                            <View style={styles.ticketCardContent}>
                                {/* Header */}
                                <View style={styles.ticketHeader}>
                                    <View style={styles.ticketTitleContainer}>
                                        <Text style={[styles.ticketTitle, { color: colors.text }]} numberOfLines={2}>
                                            {ticket.title}
                                        </Text>
                                    </View>
                                    <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(ticket.priority) + '20' }]}>
                                        <View style={[styles.priorityDot, { backgroundColor: getPriorityColor(ticket.priority) }]} />
                                        <Text style={[styles.priorityBadgeText, { color: getPriorityColor(ticket.priority) }]}>
                                            {ticket.priority || 'medium'}
                                        </Text>
                                    </View>
                                </View>

                                {/* Description */}
                                <Text style={[styles.ticketDescription, { color: colors.textSecondary }]} numberOfLines={2}>
                                    {ticket.description}
                                </Text>

                                {/* Metadata Row */}
                                <View style={styles.metadataRow}>
                                    {['CEO', 'ME_QC'].includes(userRole || '') ? (
                                        <View style={styles.metaItem}>
                                            <Ionicons name="person" size={14} color={colors.textSecondary} />
                                            <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                                                {ticket.target_name}
                                            </Text>
                                        </View>
                                    ) : ticket.issuer && (
                                        <View style={styles.metaItem}>
                                            <Ionicons name="person-circle" size={14} color={colors.textSecondary} />
                                            <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                                                {ticket.issuer.name || 'Unknown'}
                                            </Text>
                                        </View>
                                    )}

                                    {ticket.category && (
                                        <View style={styles.metaItem}>
                                            <Ionicons name="pricetag" size={14} color={colors.textSecondary} />
                                            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                                                {ticket.category}
                                            </Text>
                                        </View>
                                    )}

                                    {ticket.created_at && (
                                        <View style={[styles.metaItem, { marginLeft: 'auto' }]}>
                                            <Ionicons name="time" size={14} color={colors.textSecondary} />
                                            <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                                                {new Date(ticket.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                {/* Status Badge */}
                                <View style={styles.statusRow}>
                                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(ticket.status) }]}>
                                        <Ionicons name={getStatusIcon(ticket.status)} size={12} color="#fff" />
                                        <Text style={styles.statusText}>{ticket.status}</Text>
                                    </View>
                                </View>

                                {/* Response Indicator for CEO/ME_QC */}
                                {['CEO', 'ME_QC'].includes(userRole || '') && (ticket.status === 'ACKNOWLEDGED' || ticket.status === 'CONTESTED') && (
                                    <View style={[
                                        styles.responseIndicator,
                                        {
                                            backgroundColor: ticket.status === 'ACKNOWLEDGED' ? '#ecfdf5' : '#fef2f2',
                                            borderLeftColor: ticket.status === 'ACKNOWLEDGED' ? '#10b981' : '#ef4444'
                                        }
                                    ]}>
                                        <Ionicons
                                            name={ticket.status === 'ACKNOWLEDGED' ? "checkmark-circle" : "warning"}
                                            size={16}
                                            color={ticket.status === 'ACKNOWLEDGED' ? "#10b981" : "#ef4444"}
                                        />
                                        <Text style={[
                                            styles.responseText,
                                            { color: ticket.status === 'ACKNOWLEDGED' ? "#065f46" : "#991b1b" }
                                        ]}>
                                            {ticket.status === 'ACKNOWLEDGED' ? "Acknowledged" : "Contested"}
                                        </Text>
                                    </View>
                                )}

                                {/* Action Buttons for OPEN tickets */}
                                {ticket.status === 'OPEN' && !['CEO', 'ME_QC'].includes(userRole || '') && (
                                    <View style={styles.actionRow}>
                                        <TouchableOpacity
                                            style={[styles.actionBtn, styles.contestBtn, { borderColor: colors.error }]}
                                            onPress={() => {
                                                setSelectedTicketId(ticket.id);
                                                setContestModalVisible(true);
                                            }}
                                        >
                                            <Ionicons name="close-circle-outline" size={18} color={colors.error} />
                                            <Text style={[styles.actionBtnText, { color: colors.error }]}>Contest</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.actionBtn, styles.ackBtn, { backgroundColor: colors.primary }]}
                                            onPress={() => handleRespond(ticket.id, 'ACKNOWLEDGED')}
                                        >
                                            <Ionicons name="checkmark-circle" size={18} color="#fff" />
                                            <Text style={[styles.actionBtnText, { color: '#fff' }]}>Acknowledge</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </View>
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <View style={[styles.emptyIconCircle, { backgroundColor: colors.primary + '15' }]}>
                            <Ionicons name="checkmark-done" size={48} color={colors.primary} />
                        </View>
                        <Text style={[styles.emptyStateText, { color: colors.text }]}>
                            {filterStatus === 'ALL'
                                ? (['CEO', 'ME_QC'].includes(userRole || '') ? 'No tickets issued' : 'No tickets assigned')
                                : `No ${filterStatus.toLowerCase()} tickets`}
                        </Text>
                        <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
                            You're all clear! 🎉
                        </Text>
                    </View>
                )}
            </ScrollView>

            {/* Contest Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={contestModalVisible}
                onRequestClose={() => setContestModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                        <View style={styles.modalHeader}>
                            <View style={[styles.modalIconCircle, { backgroundColor: colors.error + '20' }]}>
                                <Ionicons name="alert-circle" size={28} color={colors.error} />
                            </View>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Contest Ticket</Text>
                            <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                                Please provide your reason for contesting this ticket
                            </Text>
                        </View>

                        <TextInput
                            style={[styles.modalInput, {
                                backgroundColor: colors.background,
                                borderColor: colors.border,
                                color: colors.text
                            }]}
                            placeholder="Type your reason here..."
                            placeholderTextColor={colors.textSecondary}
                            value={contestReason}
                            onChangeText={setContestReason}
                            multiline
                            numberOfLines={4}
                        />

                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.modalCancelBtn, { backgroundColor: colors.background }]}
                                onPress={() => setContestModalVisible(false)}
                            >
                                <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.modalSubmitBtn, { backgroundColor: colors.error }]}
                                onPress={() => {
                                    if (!contestReason.trim()) {
                                        Alert.alert("Reason Required", "Please provide a reason to contest this ticket.");
                                        return;
                                    }
                                    if (selectedTicketId) handleRespond(selectedTicketId, 'CONTESTED', contestReason);
                                }}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? (
                                    <ActivityIndicator size="small" color="#fff" />
                                ) : (
                                    <>
                                        <Ionicons name="send" size={18} color="#fff" />
                                        <Text style={styles.modalSubmitText}>Submit Contest</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Enhanced Detail Modal */}
            <Modal
                animationType="slide"
                transparent={true}
                visible={detailModalVisible}
                onRequestClose={() => setDetailModalVisible(false)}
            >
                <View style={styles.detailModalOverlay}>
                    <View style={[styles.detailModalContainer, { backgroundColor: colors.card }]}>
                        {selectedTicket && (
                            <>
                                {/* Modal Header */}
                                <View style={[styles.detailModalHeader, { backgroundColor: getStatusColor(selectedTicket.status) }]}>
                                    <View style={styles.detailModalHeaderTop}>
                                        <View style={styles.statusPillWhite}>
                                            <Ionicons name={getStatusIcon(selectedTicket.status)} size={16} color={getStatusColor(selectedTicket.status)} />
                                            <Text style={[styles.statusPillWhiteText, { color: getStatusColor(selectedTicket.status) }]}>
                                                {selectedTicket.status?.replace(/_/g, ' ')}
                                            </Text>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => setDetailModalVisible(false)}
                                            style={styles.closeButtonWhite}
                                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        >
                                            <Ionicons name="close" size={24} color="#fff" />
                                        </TouchableOpacity>
                                    </View>
                                    <Text style={styles.detailModalTitle} numberOfLines={2}>
                                        {selectedTicket.title}
                                    </Text>
                                    <View style={styles.detailModalMeta}>
                                        <View style={styles.detailModalMetaItem}>
                                            <Ionicons name="flag" size={14} color="rgba(255,255,255,0.8)" />
                                            <Text style={styles.detailModalMetaText}>
                                                {(selectedTicket.priority || 'Medium').toUpperCase()} PRIORITY
                                            </Text>
                                        </View>
                                        {selectedTicket.category && (
                                            <View style={styles.detailModalMetaItem}>
                                                <Ionicons name="pricetag" size={14} color="rgba(255,255,255,0.8)" />
                                                <Text style={styles.detailModalMetaText}>
                                                    {selectedTicket.category}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                </View>

                                {/* Modal Body */}
                                <ScrollView
                                    style={styles.detailModalBody}
                                    showsVerticalScrollIndicator={false}
                                    contentContainerStyle={styles.detailModalBodyContent}
                                >
                                    {/* Info Cards */}
                                    <View style={styles.detailInfoRow}>
                                        <View style={[styles.detailInfoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                            <View style={[styles.detailInfoIconWrapper, { backgroundColor: colors.primary + '15' }]}>
                                                <Ionicons name="person" size={20} color={colors.primary} />
                                            </View>
                                            <Text style={[styles.detailInfoLabel, { color: colors.textSecondary }]}>
                                                {['CEO', 'ME_QC'].includes(userRole || '') ? 'Issued To' : 'Issued By'}
                                            </Text>
                                            <Text style={[styles.detailInfoValue, { color: colors.text }]} numberOfLines={1}>
                                                {['CEO', 'ME_QC'].includes(userRole || '')
                                                    ? selectedTicket.target_name
                                                    : (selectedTicket.issuer?.name || 'Administrator')}
                                            </Text>
                                        </View>

                                        <View style={[styles.detailInfoCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                            <View style={[styles.detailInfoIconWrapper, { backgroundColor: colors.primary + '15' }]}>
                                                <Ionicons name="calendar" size={20} color={colors.primary} />
                                            </View>
                                            <Text style={[styles.detailInfoLabel, { color: colors.textSecondary }]}>Date Issued</Text>
                                            <Text style={[styles.detailInfoValue, { color: colors.text }]}>
                                                {selectedTicket.created_at
                                                    ? new Date(selectedTicket.created_at).toLocaleDateString('en-US', {
                                                        month: 'short',
                                                        day: 'numeric',
                                                        year: 'numeric'
                                                    })
                                                    : 'N/A'}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Description Section */}
                                    <View style={[styles.detailDescriptionCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                        <View style={styles.detailDescriptionHeader}>
                                            <Ionicons name="document-text" size={18} color={colors.primary} />
                                            <Text style={[styles.detailDescriptionLabel, { color: colors.text }]}>Description</Text>
                                        </View>
                                        <Text style={[styles.detailDescriptionText, { color: colors.textSecondary }]}>
                                            {selectedTicket.description || 'No description provided.'}
                                        </Text>
                                    </View>

                                    {/* Response Status for CEO/ME_QC */}
                                    {['CEO', 'ME_QC'].includes(userRole || '') && (selectedTicket.status === 'ACKNOWLEDGED' || selectedTicket.status === 'CONTESTED') && (
                                        <View style={[
                                            styles.detailResponseCard,
                                            {
                                                backgroundColor: selectedTicket.status === 'ACKNOWLEDGED' ? '#ecfdf5' : '#fef2f2',
                                                borderLeftColor: selectedTicket.status === 'ACKNOWLEDGED' ? '#10b981' : '#ef4444'
                                            }
                                        ]}>
                                            <View style={styles.detailResponseHeader}>
                                                <View style={[
                                                    styles.detailResponseIconWrapper,
                                                    { backgroundColor: selectedTicket.status === 'ACKNOWLEDGED' ? '#10b981' : '#ef4444' }
                                                ]}>
                                                    <Ionicons
                                                        name={selectedTicket.status === 'ACKNOWLEDGED' ? "checkmark" : "alert"}
                                                        size={16}
                                                        color="#fff"
                                                    />
                                                </View>
                                                <Text style={[
                                                    styles.detailResponseTitle,
                                                    { color: selectedTicket.status === 'ACKNOWLEDGED' ? "#065f46" : "#991b1b" }
                                                ]}>
                                                    {selectedTicket.status === 'ACKNOWLEDGED' ? 'Staff Acknowledged' : 'Staff Contested'}
                                                </Text>
                                            </View>
                                            {selectedTicket.status === 'CONTESTED' && selectedTicket.contest_note && (
                                                <View style={styles.detailResponseNote}>
                                                    <Text style={styles.detailResponseNoteLabel}>Contest Reason:</Text>
                                                    <Text style={styles.detailResponseNoteText}>
                                                        "{selectedTicket.contest_note}"
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                    )}
                                </ScrollView>

                                {/* Footer Actions for CEO/ME_QC with CONTESTED tickets */}
                                {['CEO', 'ME_QC'].includes(userRole || '') && selectedTicket.status === 'CONTESTED' && (
                                    <View style={[styles.detailModalFooter, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                                        <TouchableOpacity
                                            style={[styles.detailFooterBtn, styles.detailFooterBtnOutline, { borderColor: '#ef4444' }]}
                                            onPress={() => {
                                                console.log('[Ticket] Void button pressed');
                                                const ticketId = selectedTicket.id;
                                                Alert.alert(
                                                    "Void Ticket",
                                                    "Are you sure you want to void this ticket? This will dismiss it completely.",
                                                    [
                                                        { text: "Cancel", style: "cancel" },
                                                        {
                                                            text: "Void Ticket",
                                                            style: 'destructive',
                                                            onPress: () => {
                                                                console.log('[Ticket] Void confirmed, calling handleRespond');
                                                                setDetailModalVisible(false);
                                                                handleRespond(ticketId, 'VOIDED');
                                                            }
                                                        }
                                                    ]
                                                );
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="trash-outline" size={20} color="#ef4444" />
                                            <Text style={[styles.detailFooterBtnText, { color: '#ef4444' }]}>Void Ticket</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.detailFooterBtn, styles.detailFooterBtnFilled, { backgroundColor: colors.primary }]}
                                            onPress={() => {
                                                console.log('[Ticket] Resolve button pressed');
                                                const ticketId = selectedTicket.id;
                                                Alert.alert(
                                                    "Resolve Ticket",
                                                    "Are you sure you want to uphold this ticket?",
                                                    [
                                                        { text: "Cancel", style: "cancel" },
                                                        {
                                                            text: "Resolve",
                                                            onPress: () => {
                                                                console.log('[Ticket] Resolve confirmed, calling handleRespond');
                                                                setDetailModalVisible(false);
                                                                handleRespond(ticketId, 'RESOLVED');
                                                            }
                                                        }
                                                    ]
                                                );
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="checkmark-done-circle" size={20} color="#fff" />
                                            <Text style={[styles.detailFooterBtnText, { color: '#fff' }]}>Uphold & Resolve</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {/* Footer Actions for Staff with OPEN tickets */}
                                {selectedTicket.status === 'OPEN' && !['CEO', 'ME_QC'].includes(userRole || '') && (
                                    <View style={[styles.detailModalFooter, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                                        <TouchableOpacity
                                            style={[styles.detailFooterBtn, styles.detailFooterBtnOutline, { borderColor: '#ef4444' }]}
                                            onPress={() => {
                                                setDetailModalVisible(false);
                                                setSelectedTicketId(selectedTicket.id);
                                                setTimeout(() => setContestModalVisible(true), 300);
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="close-circle-outline" size={20} color="#ef4444" />
                                            <Text style={[styles.detailFooterBtnText, { color: '#ef4444' }]}>Contest</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.detailFooterBtn, styles.detailFooterBtnFilled, { backgroundColor: colors.primary }]}
                                            onPress={() => {
                                                setDetailModalVisible(false);
                                                handleRespond(selectedTicket.id, 'ACKNOWLEDGED');
                                            }}
                                            activeOpacity={0.7}
                                        >
                                            <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                            <Text style={[styles.detailFooterBtnText, { color: '#fff' }]}>Acknowledge</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {/* Close button for resolved/acknowledged tickets */}
                                {(selectedTicket.status === 'RESOLVED' || selectedTicket.status === 'VOIDED' ||
                                    (selectedTicket.status === 'ACKNOWLEDGED' && !['CEO', 'ME_QC'].includes(userRole || '')) ||
                                    (selectedTicket.status === 'CONTESTED' && !['CEO', 'ME_QC'].includes(userRole || ''))) && (
                                        <View style={[styles.detailModalFooter, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                                            <TouchableOpacity
                                                style={[styles.detailFooterBtn, styles.detailFooterBtnFilled, { backgroundColor: colors.primary, flex: 1 }]}
                                                onPress={() => setDetailModalVisible(false)}
                                                activeOpacity={0.7}
                                            >
                                                <Ionicons name="close" size={20} color="#fff" />
                                                <Text style={[styles.detailFooterBtnText, { color: '#fff' }]}>Close</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                            </>
                        )}
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerContainer: {
        marginBottom: 8,
    },
    header: {
        paddingTop: 16,
        paddingHorizontal: 20,
        paddingBottom: 16,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: '800',
        letterSpacing: -0.5,
        marginBottom: 4,
    },
    headerSubtitle: {
        fontSize: 14,
        fontWeight: '500',
        opacity: 0.7,
    },
    refreshButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
    },
    filterContainer: {
        marginTop: 8,
    },
    filterContent: {
        paddingRight: 20,
        gap: 8,
    },
    filterTab: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        borderWidth: 1.5,
        gap: 8,
    },
    filterTabText: {
        fontSize: 13,
        fontWeight: '700',
    },
    filterBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
        minWidth: 24,
        alignItems: 'center',
    },
    filterBadgeText: {
        fontSize: 11,
        fontWeight: '800',
    },
    scrollContent: {
        padding: 20,
        paddingTop: 12,
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        fontWeight: '500',
    },
    ticketCard: {
        borderRadius: 20,
        marginBottom: 16,
        overflow: 'hidden',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 3,
    },
    priorityStrip: {
        height: 4,
        width: '100%',
    },
    ticketCardContent: {
        padding: 18,
    },
    ticketHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
        gap: 12,
    },
    ticketTitleContainer: {
        flex: 1,
    },
    ticketTitle: {
        fontSize: 17,
        fontWeight: '700',
        lineHeight: 24,
        letterSpacing: -0.3,
    },
    priorityBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
        gap: 6,
    },
    priorityDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    priorityBadgeText: {
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    ticketDescription: {
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 14,
    },
    metadataRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 12,
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        maxWidth: '45%',
    },
    metaText: {
        fontSize: 12,
        fontWeight: '500',
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        gap: 6,
    },
    statusText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    responseIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        borderRadius: 12,
        borderLeftWidth: 3,
        gap: 10,
        marginTop: 12,
    },
    responseText: {
        fontSize: 13,
        fontWeight: '600',
    },
    actionRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 12,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 12,
        gap: 6,
    },
    contestBtn: {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
    },
    ackBtn: {
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 2,
    },
    actionBtnText: {
        fontSize: 14,
        fontWeight: '700',
    },
    emptyState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 80,
        paddingHorizontal: 40,
    },
    emptyIconCircle: {
        width: 96,
        height: 96,
        borderRadius: 48,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 20,
    },
    emptyStateText: {
        fontSize: 20,
        fontWeight: '700',
        marginBottom: 8,
        textAlign: 'center',
    },
    emptyStateSubtext: {
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
    },
    loginButton: {
        marginTop: 24,
        paddingVertical: 14,
        paddingHorizontal: 32,
        borderRadius: 16,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    loginButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'center',
        padding: 20,
    },
    modalContent: {
        borderRadius: 28,
        padding: 28,
        maxHeight: '80%',
    },
    modalHeader: {
        alignItems: 'center',
        marginBottom: 24,
    },
    modalIconCircle: {
        width: 64,
        height: 64,
        borderRadius: 32,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 24,
        fontWeight: '800',
        marginBottom: 8,
        textAlign: 'center',
    },
    modalSubtitle: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
    modalInput: {
        borderWidth: 1.5,
        borderRadius: 16,
        padding: 16,
        height: 140,
        textAlignVertical: 'top',
        fontSize: 15,
        marginBottom: 24,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
    },
    modalBtn: {
        flex: 1,
        height: 54,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    modalCancelBtn: {
        borderWidth: 1.5,
        borderColor: '#e5e7eb',
    },
    modalCancelText: {
        fontWeight: '700',
        fontSize: 15,
    },
    modalSubmitBtn: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    modalSubmitText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 15,
    },
    detailModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    detailModalContainer: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        maxHeight: '92%',
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.25,
        shadowRadius: 20,
        elevation: 10,
    },
    detailModalHeader: {
        padding: 24,
        paddingBottom: 20,
    },
    detailModalHeaderTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    statusPillWhite: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    statusPillWhiteText: {
        fontSize: 12,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    closeButtonWhite: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    detailModalTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: '#fff',
        lineHeight: 28,
        marginBottom: 14,
    },
    detailModalMeta: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
    },
    detailModalMetaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    detailModalMetaText: {
        fontSize: 12,
        fontWeight: '600',
        color: 'rgba(255,255,255,0.85)',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    detailModalBody: {
        maxHeight: 350,
    },
    detailModalBodyContent: {
        padding: 24,
        paddingTop: 20,
    },
    detailInfoRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 16,
    },
    detailInfoCard: {
        flex: 1,
        padding: 16,
        borderRadius: 16,
        borderWidth: 1,
        alignItems: 'center',
        gap: 8,
    },
    detailInfoIconWrapper: {
        width: 44,
        height: 44,
        borderRadius: 22,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 4,
    },
    detailInfoLabel: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },
    detailInfoValue: {
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
    },
    detailDescriptionCard: {
        padding: 18,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: 16,
    },
    detailDescriptionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 12,
    },
    detailDescriptionLabel: {
        fontSize: 15,
        fontWeight: '700',
    },
    detailDescriptionText: {
        fontSize: 15,
        lineHeight: 24,
    },
    detailResponseCard: {
        padding: 18,
        borderRadius: 16,
        borderLeftWidth: 4,
        marginBottom: 16,
    },
    detailResponseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    detailResponseIconWrapper: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    detailResponseTitle: {
        fontSize: 16,
        fontWeight: '700',
    },
    detailResponseNote: {
        marginTop: 12,
        marginLeft: 44,
    },
    detailResponseNoteLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: '#7f1d1d',
        marginBottom: 4,
    },
    detailResponseNoteText: {
        fontSize: 14,
        fontStyle: 'italic',
        color: '#991b1b',
        lineHeight: 22,
    },
    detailModalFooter: {
        flexDirection: 'row',
        padding: 20,
        paddingBottom: 32,
        gap: 12,
        borderTopWidth: 1,
    },
    detailFooterBtn: {
        flex: 1,
        height: 52,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    detailFooterBtnOutline: {
        backgroundColor: 'transparent',
        borderWidth: 2,
    },
    detailFooterBtnFilled: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    detailFooterBtnText: {
        fontSize: 15,
        fontWeight: '700',
    },
});

