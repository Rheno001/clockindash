import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getAllTickets, getCurrentUser, respondToTicket, setAuthToken } from '@/services/api';
import { getToken, getUserId, getUserRole } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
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
                Alert.alert("Not Authenticated", "Please log in to see your tickets.");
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
        setIsSubmitting(true);
        try {
            const token = await getToken();
            if (!token) return;
            setAuthToken(token);

            await respondToTicket(ticketId, { status, contest_note: reason });
            Alert.alert("Success", `Ticket ${status.toLowerCase()} successfully.`);
            setContestModalVisible(false);
            setContestReason('');
            fetchTickets();
        } catch (error: any) {
            console.error("Failed to respond to ticket:", error);
            Alert.alert("Error", error.response?.data?.message || "Failed to submit your response.");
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
                animationType="fade"
                transparent={true}
                visible={detailModalVisible}
                onRequestClose={() => setDetailModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.detailModalContent, { backgroundColor: colors.card }]}>
                        {selectedTicket && (
                            <>
                                {/* Header with gradient background */}
                                <View style={[styles.detailHeader, { backgroundColor: getStatusColor(selectedTicket.status) + '15' }]}>
                                    <View style={styles.detailHeaderTop}>
                                        <View style={[styles.statusPill, { backgroundColor: getStatusColor(selectedTicket.status) }]}>
                                            <Ionicons name={getStatusIcon(selectedTicket.status)} size={14} color="#fff" />
                                            <Text style={styles.statusPillText}>{selectedTicket.status}</Text>
                                        </View>
                                        <TouchableOpacity
                                            onPress={() => setDetailModalVisible(false)}
                                            style={[styles.closeButton, { backgroundColor: colors.background }]}
                                        >
                                            <Ionicons name="close" size={22} color={colors.text} />
                                        </TouchableOpacity>
                                    </View>

                                    <Text style={[styles.detailTitle, { color: colors.text }]}>
                                        {selectedTicket.title}
                                    </Text>

                                    <View style={styles.detailMetaRow}>
                                        <View style={[styles.detailMetaBadge, { backgroundColor: getPriorityColor(selectedTicket.priority) + '20' }]}>
                                            <Ionicons name="flag" size={14} color={getPriorityColor(selectedTicket.priority)} />
                                            <Text style={[styles.detailMetaText, { color: getPriorityColor(selectedTicket.priority) }]}>
                                                {selectedTicket.priority || 'Medium'} Priority
                                            </Text>
                                        </View>
                                        {selectedTicket.category && (
                                            <View style={[styles.detailMetaBadge, { backgroundColor: colors.background }]}>
                                                <Ionicons name="pricetag" size={14} color={colors.textSecondary} />
                                                <Text style={[styles.detailMetaText, { color: colors.textSecondary }]}>
                                                    {selectedTicket.category}
                                                </Text>
                                            </View>
                                        )}
                                    </View>
                                </View>

                                <ScrollView style={styles.detailBody} showsVerticalScrollIndicator={false}>
                                    {/* Info Cards */}
                                    <View style={styles.infoCardsRow}>
                                        <View style={[styles.infoCard, { backgroundColor: colors.background }]}>
                                            <Ionicons name="person-circle" size={24} color={colors.primary} />
                                            <Text style={[styles.infoCardLabel, { color: colors.textSecondary }]}>
                                                {['CEO', 'ME_QC'].includes(userRole || '') ? 'ISSUED TO' : 'ISSUED BY'}
                                            </Text>
                                            <Text style={[styles.infoCardValue, { color: colors.text }]}>
                                                {['CEO', 'ME_QC'].includes(userRole || '')
                                                    ? selectedTicket.target_name
                                                    : (selectedTicket.issuer?.name || 'Administrator')}
                                            </Text>
                                        </View>

                                        <View style={[styles.infoCard, { backgroundColor: colors.background }]}>
                                            <Ionicons name="calendar" size={24} color={colors.primary} />
                                            <Text style={[styles.infoCardLabel, { color: colors.textSecondary }]}>DATE ISSUED</Text>
                                            <Text style={[styles.infoCardValue, { color: colors.text }]}>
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

                                    {/* Description */}
                                    <View style={[styles.descriptionSection, { backgroundColor: colors.background }]}>
                                        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>DESCRIPTION</Text>
                                        <Text style={[styles.descriptionText, { color: colors.text }]}>
                                            {selectedTicket.description}
                                        </Text>
                                    </View>

                                    {/* Response Status for CEO/ME_QC */}
                                    {['CEO', 'ME_QC'].includes(userRole || '') && (selectedTicket.status === 'ACKNOWLEDGED' || selectedTicket.status === 'CONTESTED') && (
                                        <View style={[
                                            styles.responseBox,
                                            {
                                                backgroundColor: selectedTicket.status === 'ACKNOWLEDGED' ? '#ecfdf5' : '#fef2f2',
                                                borderColor: selectedTicket.status === 'ACKNOWLEDGED' ? '#10b981' : '#ef4444'
                                            }
                                        ]}>
                                            <View style={styles.responseBoxHeader}>
                                                <Ionicons
                                                    name={selectedTicket.status === 'ACKNOWLEDGED' ? "checkmark-circle" : "warning"}
                                                    size={28}
                                                    color={selectedTicket.status === 'ACKNOWLEDGED' ? "#10b981" : "#ef4444"}
                                                />
                                                <Text style={[
                                                    styles.responseBoxTitle,
                                                    { color: selectedTicket.status === 'ACKNOWLEDGED' ? "#065f46" : "#991b1b" }
                                                ]}>
                                                    {selectedTicket.status === 'ACKNOWLEDGED' ? 'Ticket Acknowledged' : 'Ticket Contested'}
                                                </Text>
                                            </View>
                                            {selectedTicket.status === 'CONTESTED' && selectedTicket.contest_note && (
                                                <Text style={[styles.responseBoxText, { color: "#7f1d1d" }]}>
                                                    "{selectedTicket.contest_note}"
                                                </Text>
                                            )}
                                        </View>
                                    )}
                                </ScrollView>

                                {/* Footer Actions */}
                                {['CEO', 'ME_QC'].includes(userRole || '') && selectedTicket.status === 'CONTESTED' && (
                                    <View style={[styles.detailFooter, { borderTopColor: colors.border }]}>
                                        <TouchableOpacity
                                            style={[styles.footerBtn, styles.voidBtn, { borderColor: colors.textSecondary }]}
                                            onPress={() => {
                                                Alert.alert(
                                                    "Void Ticket",
                                                    "Are you sure you want to void this ticket? This will dismiss it completely.",
                                                    [
                                                        { text: "Cancel", style: "cancel" },
                                                        {
                                                            text: "Void Ticket",
                                                            style: 'destructive',
                                                            onPress: () => {
                                                                setDetailModalVisible(false);
                                                                handleRespond(selectedTicket.id, 'VOIDED');
                                                            }
                                                        }
                                                    ]
                                                );
                                            }}
                                        >
                                            <Ionicons name="trash-outline" size={20} color={colors.textSecondary} />
                                            <Text style={[styles.footerBtnText, { color: colors.textSecondary }]}>Void</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.footerBtn, styles.resolveBtn, { backgroundColor: colors.primary }]}
                                            onPress={() => {
                                                Alert.alert(
                                                    "Resolve Ticket",
                                                    "Are you sure you want to uphold this ticket?",
                                                    [
                                                        { text: "Cancel", style: "cancel" },
                                                        {
                                                            text: "Resolve",
                                                            onPress: () => {
                                                                setDetailModalVisible(false);
                                                                handleRespond(selectedTicket.id, 'RESOLVED');
                                                            }
                                                        }
                                                    ]
                                                );
                                            }}
                                        >
                                            <Ionicons name="checkmark-done-circle" size={20} color="#fff" />
                                            <Text style={[styles.footerBtnText, { color: '#fff' }]}>Resolve</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {selectedTicket.status === 'OPEN' && !['CEO', 'ME_QC'].includes(userRole || '') && (
                                    <View style={[styles.detailFooter, { borderTopColor: colors.border }]}>
                                        <TouchableOpacity
                                            style={[styles.footerBtn, styles.voidBtn, { borderColor: colors.error }]}
                                            onPress={() => {
                                                setDetailModalVisible(false);
                                                setSelectedTicketId(selectedTicket.id);
                                                setContestModalVisible(true);
                                            }}
                                        >
                                            <Ionicons name="close-circle-outline" size={20} color={colors.error} />
                                            <Text style={[styles.footerBtnText, { color: colors.error }]}>Contest</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.footerBtn, styles.resolveBtn, { backgroundColor: colors.primary }]}
                                            onPress={() => {
                                                setDetailModalVisible(false);
                                                handleRespond(selectedTicket.id, 'ACKNOWLEDGED');
                                            }}
                                        >
                                            <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                            <Text style={[styles.footerBtnText, { color: '#fff' }]}>Acknowledge</Text>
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
    detailModalContent: {
        borderRadius: 28,
        maxHeight: '90%',
        overflow: 'hidden',
    },
    detailHeader: {
        padding: 24,
        paddingBottom: 20,
    },
    detailHeaderTop: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    statusPill: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 20,
        gap: 6,
    },
    statusPillText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '800',
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    closeButton: {
        width: 36,
        height: 36,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
    },
    detailTitle: {
        fontSize: 24,
        fontWeight: '800',
        lineHeight: 32,
        marginBottom: 16,
        letterSpacing: -0.5,
    },
    detailMetaRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    detailMetaBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        gap: 6,
    },
    detailMetaText: {
        fontSize: 13,
        fontWeight: '600',
    },
    detailBody: {
        paddingHorizontal: 24,
        paddingBottom: 24,
    },
    infoCardsRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 20,
    },
    infoCard: {
        flex: 1,
        padding: 16,
        borderRadius: 16,
        alignItems: 'center',
        gap: 8,
    },
    infoCardLabel: {
        fontSize: 10,
        fontWeight: '700',
        letterSpacing: 1,
        textTransform: 'uppercase',
    },
    infoCardValue: {
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
    },
    descriptionSection: {
        padding: 18,
        borderRadius: 16,
        marginBottom: 20,
    },
    sectionLabel: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1,
        marginBottom: 10,
        textTransform: 'uppercase',
    },
    descriptionText: {
        fontSize: 15,
        lineHeight: 24,
    },
    responseBox: {
        padding: 18,
        borderRadius: 16,
        borderLeftWidth: 4,
        marginBottom: 20,
    },
    responseBoxHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    responseBoxTitle: {
        fontSize: 16,
        fontWeight: '700',
    },
    responseBoxText: {
        fontSize: 14,
        lineHeight: 20,
        fontStyle: 'italic',
        marginLeft: 40,
    },
    detailFooter: {
        flexDirection: 'row',
        padding: 24,
        gap: 12,
        borderTopWidth: 1,
    },
    footerBtn: {
        flex: 1,
        height: 54,
        borderRadius: 16,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 8,
    },
    voidBtn: {
        backgroundColor: 'transparent',
        borderWidth: 1.5,
    },
    resolveBtn: {
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 4,
    },
    footerBtnText: {
        fontSize: 15,
        fontWeight: '700',
    },
});
