import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator, RefreshControl, TouchableOpacity, Modal, TextInput } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getAllTickets, setAuthToken, respondToTicket, getCurrentUser } from '@/services/api';
import { getToken, getUserId, getUserRole } from '@/services/auth';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';

function getPriorityColor(priority: string | undefined | null) {
    switch (priority?.toLowerCase()) {
        case 'high': return '#ef4444';
        case 'medium': return '#f59e0b';
        case 'low': return '#10b981';
        default: return '#6b7280';
    }
}

function getStatusColor(status: string | undefined | null) {
    switch (status?.toUpperCase()) {
        case 'OPEN': return '#3b82f6';
        case 'IN_PROGRESS': return '#f59e0b';
        case 'RESOLVED': return '#10b981';
        case 'CLOSED': return '#6b7280';
        default: return '#6b7280';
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

    const fetchTickets = async () => {
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }

        try {
            const token = await getToken();
            const role = await getUserRole();
            const userId = await getUserId();

            // Fetch current user details for robust filtering (name/email)
            let currentUser: any = null;
            try {
                const userRes = await getCurrentUser();
                currentUser = userRes.data?.data || userRes.data;
            } catch (e) {
                console.log("Could not fetch current user details, using available storage IDs");
            }

            if (!token) {
                // This case should be handled by AuthProvider, but as a safeguard:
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
                // For executive roles, show tickets they ISSUED
                filteredTickets = ticketList.filter((t: any) =>
                    t.issuer_id === userId ||
                    t.issuer?.id === userId ||
                    (currentUser && (t.issuer?.email === currentUser.email || t.issuer_name === currentUser.name))
                );
            } else {
                // For other roles, show tickets assigned TO them
                // Match by ID, email, or name as requested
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
                console.log("No tickets found for this user.");
                setTickets([]);
            } else {
                Alert.alert("Error", "Could not load your tickets. Please try again later.");
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    // Fetch tickets when the screen comes into focus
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



    const handleRespond = async (ticketId: string, status: 'ACKNOWLEDGED' | 'CONTESTED', reason?: string) => {
        setIsSubmitting(true);
        try {
            const token = await getToken();
            if (!token) return;
            setAuthToken(token);

            await respondToTicket(ticketId, { status, contest_note: reason });
            Alert.alert("Success", `Ticket ${status.toLowerCase()} successfully.`);
            setContestModalVisible(false);
            setContestReason('');
            fetchTickets(); // Refresh list
        } catch (error: any) {
            console.error("Failed to respond to ticket:", error);
            Alert.alert("Error", error.response?.data?.message || "Failed to submit your response.");
        } finally {
            setIsSubmitting(false);
        }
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
                <Ionicons name="log-in-outline" size={64} color={colors.icon} />
                <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>Please Log In</Text>
                <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>Log in to view your assigned tickets.</Text>
                <TouchableOpacity style={[styles.loginButton, { backgroundColor: colors.primary }]} onPress={() => router.push('/(tabs)/Login')}>
                    <Text style={styles.loginButtonText}>Go to Login</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                    {['CEO', 'ME_QC'].includes(userRole || '') ? 'Tickets Issued by Me' : 'My Assigned Tickets'}
                </Text>
                <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                    {['CEO', 'ME_QC'].includes(userRole || '') ? `You have issued ${tickets.length} ticket(s)` : `You have ${tickets.length} ticket(s) assigned`}
                </Text>
            </View>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
            >
                {tickets.length > 0 ? (
                    tickets.map((ticket, index) => (
                        <View key={ticket.id || index} style={[styles.ticketCard, { backgroundColor: colors.card, borderLeftColor: colors.primary }]}>
                            <View style={styles.ticketHeader}>
                                <Text style={[styles.ticketTitle, { color: colors.text }]}>{ticket.title}</Text>
                                <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(ticket.priority) }]}>
                                    <Text style={styles.priorityBadgeText}>{ticket.priority || 'medium'}</Text>
                                </View>
                            </View>

                            <Text style={[styles.ticketDescription, { color: colors.textSecondary }]} numberOfLines={3}>
                                {ticket.description}
                            </Text>

                            {['CEO', 'ME_QC'].includes(userRole || '') ? (
                                <View style={styles.issuerRow}>
                                    <Ionicons name="people-outline" size={14} color={colors.textSecondary} />
                                    <Text style={[styles.issuerText, { color: colors.textSecondary }]}>Issued to: {ticket.target_name}</Text>
                                </View>
                            ) : ticket.issuer && (
                                <View style={styles.issuerRow}>
                                    <Ionicons name="person-outline" size={14} color={colors.textSecondary} />
                                    <Text style={[styles.issuerText, { color: colors.textSecondary }]}>Issued by: {ticket.issuer.name || 'Unknown'}</Text>
                                </View>
                            )}

                            <View style={styles.ticketFooter}>
                                {ticket.category && (
                                    <View style={[styles.categoryBadge, { backgroundColor: colors.background }]}>
                                        <Ionicons name="pricetag-outline" size={14} color={colors.textSecondary} />
                                        <Text style={[styles.categoryText, { color: colors.textSecondary }]}>{ticket.category}</Text>
                                    </View>
                                )}
                                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(ticket.status) }]}>
                                    <Text style={styles.statusText}>{ticket.status}</Text>
                                </View>
                                {ticket.created_at && (
                                    <Text style={[styles.dateText, { color: colors.textSecondary }]}>
                                        {new Date(ticket.created_at).toLocaleDateString()}
                                    </Text>
                                )}
                            </View>

                            {['CEO', 'ME_QC'].includes(userRole || '') && (ticket.status === 'ACKNOWLEDGED' || ticket.status === 'CONTESTED') && (
                                <View style={[
                                    styles.staffResponseContainer,
                                    { backgroundColor: ticket.status === 'ACKNOWLEDGED' ? '#f0fdf4' : '#fef2f2', borderColor: colors.border }
                                ]}>
                                    <View style={styles.responseRow}>
                                        <Ionicons
                                            name={ticket.status === 'ACKNOWLEDGED' ? "checkmark-circle" : "alert-circle"}
                                            size={16}
                                            color={ticket.status === 'ACKNOWLEDGED' ? "#16a34a" : "#dc2626"}
                                        />
                                        <Text style={[
                                            styles.staffResponseText,
                                            { color: ticket.status === 'ACKNOWLEDGED' ? "#16a34a" : "#dc2626" }
                                        ]}>
                                            {ticket.status === 'ACKNOWLEDGED'
                                                ? "This user acknowledged this ticket"
                                                : "This user contested this ticket"}
                                        </Text>
                                    </View>
                                    {ticket.status === 'CONTESTED' && ticket.contest_note && (
                                        <Text style={[styles.contestNote, { color: colors.text }]}>Reason: {ticket.contest_note}</Text>
                                    )}
                                </View>
                            )}

                            {ticket.status === 'OPEN' && (
                                <View style={[styles.actionRow, { borderTopColor: colors.border }]}>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, styles.contestBtn, { borderColor: colors.error, backgroundColor: colors.card }]}
                                        onPress={() => {
                                            setSelectedTicketId(ticket.id);
                                            setContestModalVisible(true);
                                        }}
                                    >
                                        <Text style={[styles.contestBtnText, { color: colors.error }]}>Contest</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.actionBtn, styles.ackBtn, { backgroundColor: colors.primary }]}
                                        onPress={() => handleRespond(ticket.id, 'ACKNOWLEDGED')}
                                    >
                                        <Text style={styles.ackBtnText}>Acknowledge</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="checkmark-done-outline" size={64} color={colors.icon} />
                        <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>
                            {['CEO', 'ME_QC'].includes(userRole || '') ? 'No tickets issued by you' : 'No tickets assigned to you'}
                        </Text>
                        <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
                            {['CEO', 'ME_QC'].includes(userRole || '') ? 'All clear!' : "You're all clear!"}
                        </Text>
                    </View>
                )}
            </ScrollView>

            <Modal
                animationType="slide"
                transparent={true}
                visible={contestModalVisible}
                onRequestClose={() => setContestModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>Contest Ticket</Text>
                        <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Please provide your reason for contesting this ticket:</Text>
                        <TextInput
                            style={[styles.modalInput, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]}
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
                                style={[styles.modalBtn, styles.modalSubmitBtn, { backgroundColor: colors.primary }]}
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
                                    <Text style={styles.modalSubmitText}>Submit</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5'
    },
    header: {
        backgroundColor: '#008751',
        padding: 20,
        paddingTop: 50, // For status bar
        borderBottomLeftRadius: 20,
        borderBottomRightRadius: 20,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#fff',
    },
    headerSubtitle: {
        fontSize: 14,
        color: 'rgba(255, 255, 255, 0.8)',
        marginTop: 4,
    },
    scrollContent: {
        padding: 20
    },
    loadingContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f5f5f5'
    },
    loadingText: {
        marginTop: 10,
        color: '#666',
        fontSize: 16
    },
    ticketCard: {
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        elevation: 2,
        borderLeftWidth: 5,
        borderLeftColor: '#008751'
    },
    ticketHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8
    },
    ticketTitle: {
        flex: 1,
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
        marginRight: 10
    },
    priorityBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6
    },
    priorityBadgeText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase'
    },
    ticketDescription: {
        fontSize: 14,
        color: '#666',
        marginBottom: 12,
        lineHeight: 20
    },
    ticketFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 8,
        flexWrap: 'wrap'
    },
    categoryBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f3f4f6',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
        gap: 4
    },
    categoryText: {
        fontSize: 12,
        color: '#666',
        fontWeight: '500'
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6
    },
    statusText: {
        color: '#fff',
        fontSize: 11,
        fontWeight: '600',
        textTransform: 'uppercase'
    },
    dateText: {
        fontSize: 12,
        color: '#999',
        marginLeft: 'auto'
    },
    issuerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        marginBottom: 8,
        gap: 6
    },
    issuerText: {
        fontSize: 12,
        color: '#666',
        fontWeight: '500'
    },
    staffResponseContainer: {
        marginTop: 15,
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.05)',
    },
    responseRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    staffResponseText: {
        fontSize: 13,
        fontWeight: '700',
    },
    contestNote: {
        fontSize: 12,
        color: '#4b5563',
        marginTop: 6,
        fontStyle: 'italic',
        lineHeight: 18,
    },
    emptyState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        marginTop: 50,
    },
    emptyStateText: {
        marginTop: 15,
        fontSize: 18,
        fontWeight: '600',
        color: '#888',
        textAlign: 'center'
    },
    emptyStateSubtext: {
        marginTop: 5,
        fontSize: 14,
        color: '#ccc',
        textAlign: 'center'
    },
    loginButton: {
        marginTop: 20,
        backgroundColor: '#008751',
        paddingVertical: 12,
        paddingHorizontal: 30,
        borderRadius: 25,
    },
    loginButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    actionRow: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 15,
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
        paddingTop: 15,
    },
    actionBtn: {
        flex: 1,
        height: 40,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    contestBtn: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ef4444',
    },
    contestBtnText: {
        color: '#ef4444',
        fontWeight: '700',
        fontSize: 13,
    },
    ackBtn: {
        backgroundColor: '#008751',
    },
    ackBtnText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 13,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#fff',
        borderRadius: 20,
        padding: 20,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 10,
    },
    modalLabel: {
        fontSize: 14,
        color: '#666',
        marginBottom: 15,
    },
    modalInput: {
        backgroundColor: '#f9fafb',
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        padding: 15,
        height: 120,
        textAlignVertical: 'top',
        fontSize: 15,
        marginBottom: 20,
    },
    modalActions: {
        flexDirection: 'row',
        gap: 12,
    },
    modalBtn: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalCancelBtn: {
        backgroundColor: '#f3f4f6',
    },
    modalCancelText: {
        color: '#666',
        fontWeight: '600',
    },
    modalSubmitBtn: {
        backgroundColor: '#008751',
    },
    modalSubmitText: {
        color: '#fff',
        fontWeight: '600',
    },
});
