import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, ActivityIndicator, RefreshControl, TouchableOpacity } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { useAuth } from '@/contexts/AuthContext';

export default function TicketScreen() {
    const router = useRouter();
    const { isAuthenticated } = useAuth();
    const [tickets, setTickets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchTickets = async () => {
        if (!isAuthenticated) {
            setLoading(false);
            return;
        }

        try {
            const token = await getToken();
            if (!token) {
                // This case should be handled by AuthProvider, but as a safeguard:
                Alert.alert("Not Authenticated", "Please log in to see your tickets.");
                setLoading(false);
                return;
            }
            setAuthToken(token);
            // TODO: Replace with /api/tickets and filter for this user if needed
            const { data } = { data: [] };
            const ticketList = Array.isArray(data) ? data : (data.data || []);

            const formattedTickets = ticketList.map((ticket: any) => ({
                ...ticket,
                priority: ticket.priority || (ticket.severity >= 8 ? 'high' : ticket.severity >= 4 ? 'medium' : 'low'),
                status: ticket.status || 'Open'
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

    const getPriorityColor = (priority: string) => {
        switch (priority?.toLowerCase()) {
            case 'high': return '#ef4444';
            case 'medium': return '#f59e0b';
            case 'low': return '#10b981';
            default: return '#6b7280';
        }
    };

    const getStatusColor = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'OPEN': return '#3b82f6';
            case 'IN_PROGRESS': return '#f59e0b';
            case 'RESOLVED': return '#10b981';
            case 'CLOSED': return '#6b7280';
            default: return '#6b7280';
        }
    };

    if (loading) {
        return (
            <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#008751" />
                <Text style={styles.loadingText}>Loading your tickets...</Text>
            </View>
        );
    }

    if (!isAuthenticated) {
        return (
            <View style={styles.emptyState}>
                <Ionicons name="log-in-outline" size={64} color="#ccc" />
                <Text style={styles.emptyStateText}>Please Log In</Text>
                <Text style={styles.emptyStateSubtext}>Log in to view your assigned tickets.</Text>
                <TouchableOpacity style={styles.loginButton} onPress={() => router.push('/(tabs)/Login')}>
                    <Text style={styles.loginButtonText}>Go to Login</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>My Assigned Tickets</Text>
                <Text style={styles.headerSubtitle}>You have {tickets.length} ticket(s)</Text>
            </View>
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#008751"]} />}
            >
                {tickets.length > 0 ? (
                    tickets.map((ticket, index) => (
                        <View key={ticket.id || index} style={styles.ticketCard}>
                            <View style={styles.ticketHeader}>
                                <Text style={styles.ticketTitle}>{ticket.title}</Text>
                                <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(ticket.priority) }]}>
                                    <Text style={styles.priorityBadgeText}>{ticket.priority || 'medium'}</Text>
                                </View>
                            </View>

                            <Text style={styles.ticketDescription} numberOfLines={3}>
                                {ticket.description}
                            </Text>

                            <View style={styles.ticketFooter}>
                                {ticket.category && (
                                    <View style={styles.categoryBadge}>
                                        <Ionicons name="pricetag-outline" size={14} color="#666" />
                                        <Text style={styles.categoryText}>{ticket.category}</Text>
                                    </View>
                                )}
                                <View style={[styles.statusBadge, { backgroundColor: getStatusColor(ticket.status) }]}>
                                    <Text style={styles.statusText}>{ticket.status}</Text>
                                </View>
                                {ticket.created_at && (
                                    <Text style={styles.dateText}>
                                        {new Date(ticket.created_at).toLocaleDateString()}
                                    </Text>
                                )}
                            </View>
                        </View>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="checkmark-done-outline" size={64} color="#ccc" />
                        <Text style={styles.emptyStateText}>No tickets assigned to you</Text>
                        <Text style={styles.emptyStateSubtext}>
                            You&apos;re all clear!
                        </Text>
                    </View>
                )}
            </ScrollView>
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
});
