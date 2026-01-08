import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { sendMessage, getMyMessages, getInboxMessages, setAuthToken, getAllUsers, getBranches, api } from '@/services/api';
import { getToken } from '@/services/auth';
import { useTheme } from '@/contexts/ThemeContext';

// The JWT token provided for this specific messaging session
const MESSAGE_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";

export default function MessageManagementScreen() {
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const [messages, setMessages] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [users, setUsers] = useState<any[]>([]);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedUser, setSelectedUser] = useState<any>(null);
    const [messageContent, setMessageContent] = useState('');

    useEffect(() => {
        initializeScreen();
    }, []);

    const initializeScreen = async () => {
        setLoading(true);
        // We use the provided token for messaging
        setAuthToken(MESSAGE_TOKEN);
        await fetchMessages();
        await fetchUsers();
        setLoading(false);
    };

    const findArray = (obj: any): any[] => {
        if (!obj) return [];
        if (Array.isArray(obj)) return obj;
        const data = obj.data || obj;
        if (Array.isArray(data)) return data;
        if (data.data && Array.isArray(data.data)) return data.data;
        if (data.messages && Array.isArray(data.messages)) return data.messages;
        if (data.users && Array.isArray(data.users)) return data.users;
        for (const key in data) {
            if (Array.isArray(data[key])) return data[key];
        }
        return [];
    };

    const fetchMessages = async () => {
        try {
            const response = await getInboxMessages() as any;
            setMessages(findArray(response));
        } catch (error) {
            console.log("Fetch messages error (expected if 404):", error);
            setMessages([]);
        }
    };

    const fetchUsers = async () => {
        try {
            setLoadingUsers(true);
            const DISCOVERY_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjAwYzYxZDRiLTBhN2ItNDBiZC04OTBlLTMxNTVlMTJiZGUzMyIsImlhdCI6MTc2NDY3MjAzNywiZXhwIjoxNzY3MjY0MDM3fQ.apOcWxzeqawJV5W0s2J1OLrGA7YnyCEvT9wN6ZA4a2c";
            setAuthToken(DISCOVERY_TOKEN);
            let allStaff: any[] = [];

            // 1. Fetch Branches first
            let fetchedBranches: any[] = [];
            try {
                const branchRes = await getBranches() as any;
                fetchedBranches = findArray(branchRes);
            } catch (e) { }

            // Fallback for branches
            if (fetchedBranches.length === 0) {
                try {
                    const fallbackRes = await api.get("/api/branches") as any;
                    fetchedBranches = findArray(fallbackRes.data);
                } catch (e) { }
            }

            if (fetchedBranches.length > 0) {
                const paths = [
                    (id: string) => `/api/branches/${id}/employees`,
                    (id: string) => `/api/branches/${id}/staff`,
                    (id: string) => `/api/users?branch_id=${id}`
                ];

                for (const branch of fetchedBranches) {
                    const bId = branch.id || branch.uuid || branch._id || branch.ID;
                    if (!bId) continue;

                    for (const getPath of paths) {
                        try {
                            const url = getPath(bId);
                            const res = await api.get(url);
                            const employees = findArray(res.data);

                            if (employees.length > 0) {
                                employees.forEach((emp: any) => {
                                    if (!allStaff.find(u => u.id === emp.id || u.email === emp.email)) {
                                        allStaff.push({ ...emp, branchName: branch.name });
                                    }
                                });
                                break;
                            }
                        } catch (e) { }
                    }
                }
            }

            // 2. Global Fallback
            if (allStaff.length === 0) {
                const globals = ["/api/users", "/api/employees"];
                for (const url of globals) {
                    try {
                        const res = await api.get(url);
                        const data = findArray(res.data);
                        if (data.length > 0) {
                            allStaff = data;
                            break;
                        }
                    } catch (e) { }
                }
            }

            setUsers(allStaff.filter(u => u && (u.id || u.name)));
            setAuthToken(MESSAGE_TOKEN); // Revert to messaging token for actual sending
        } catch (error) {
            console.error("Discovery error:", error);
        } finally {
            setLoadingUsers(false);
        }
    };

    const handleSendMessage = async () => {
        if (!selectedUser) {
            Alert.alert("Error", "Please select a recipient");
            return;
        }
        if (!messageContent.trim()) {
            Alert.alert("Error", "Please enter a message");
            return;
        }

        try {
            setSending(true);
            const payload = {
                receiver_id: selectedUser.id,
                content: messageContent.trim()
            };

            await sendMessage(payload);
            Alert.alert("Success", "Message sent successfully");
            setMessageContent('');
            fetchMessages(); // Refresh message list
        } catch (error: any) {
            Alert.alert("Error", "Failed to send message. Please ensure the messaging endpoint is active.");
        } finally {
            setSending(false);
        }
    };

    const filteredUsers = users.filter(user =>
        (user.name && user.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (user.email && user.email.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={[styles.container, { backgroundColor: colors.background }]}
        >
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Messages</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.refreshButton, { backgroundColor: colors.background }]} onPress={initializeScreen}>
                    <Ionicons name="refresh" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* User Selection Section */}
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>New Message</Text>
                    <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Ionicons name="search" size={20} color={colors.icon} style={styles.searchIcon} />
                        <TextInput
                            style={[styles.searchInput, { color: colors.text }]}
                            placeholder="Find a colleague..."
                            placeholderTextColor={colors.textSecondary}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                    </View>

                    {searchQuery.length > 0 && (
                        <View style={[styles.userList, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            {filteredUsers.slice(0, 5).map(user => (
                                <TouchableOpacity
                                    key={user.id}
                                    style={[styles.userItem, { borderBottomColor: colors.border }, selectedUser?.id === user.id && { backgroundColor: colors.background }]}
                                    onPress={() => {
                                        setSelectedUser(user);
                                        setSearchQuery('');
                                    }}
                                >
                                    <View style={styles.userAvatar}>
                                        <Text style={styles.avatarText}>{user.name?.[0]}</Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.userName, { color: colors.text }]}>{user.name}</Text>
                                        <Text style={[styles.userRole, { color: colors.textSecondary }]}>{user.role || 'Staff'} {user.branchName ? `• ${user.branchName}` : ''}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}

                    {selectedUser && (
                        <View style={[styles.selectedUserCard, { backgroundColor: colors.card, borderColor: colors.primary }]}>
                            <Text style={[styles.toLabel, { color: colors.primary }]}>To:</Text>
                            <View style={styles.selectedUserInfo}>
                                <Text style={[styles.selectedUserName, { color: colors.primary }]}>{selectedUser.name}</Text>
                                <TouchableOpacity onPress={() => setSelectedUser(null)}>
                                    <Ionicons name="close-circle" size={20} color={colors.error} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}

                    <View style={styles.messageInputContainer}>
                        <TextInput
                            style={[styles.messageInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]}
                            placeholder="Type your message..."
                            placeholderTextColor={colors.textSecondary}
                            value={messageContent}
                            onChangeText={setMessageContent}
                            multiline
                        />
                        <TouchableOpacity
                            style={[styles.sendButton, { backgroundColor: colors.primary }, (!selectedUser || !messageContent.trim() || sending) && styles.sendButtonDisabled]}
                            onPress={handleSendMessage}
                            disabled={!selectedUser || !messageContent.trim() || sending}
                        >
                            {sending ? <ActivityIndicator size="small" color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Messages List Section */}
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Inbox</Text>
                    {loading ? (
                        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
                    ) : messages.length > 0 ? (
                        messages.map((msg, index) => (
                            <View key={msg.id || index} style={[styles.messageCard, { backgroundColor: colors.card }]}>
                                <View style={styles.messageHeader}>
                                    <View>
                                        <Text style={[styles.messageSender, { color: colors.text }]}>{msg.sender?.name || 'Unknown User'}</Text>
                                        {msg.sender?.role && <Text style={[styles.senderRole, { color: colors.primary }]}>{msg.sender.role}</Text>}
                                    </View>
                                    <Text style={[styles.messageTime, { color: colors.textSecondary }]}>{new Date(msg.created_at).toLocaleDateString()}</Text>
                                </View>
                                <Text style={[styles.messageContent, { color: colors.textSecondary }]}>{msg.content}</Text>
                                {!msg.is_read && <View style={[styles.readDot, { backgroundColor: colors.primary }]} />}
                            </View>
                        ))
                    ) : (
                        <View style={styles.emptyState}>
                            <Ionicons name="mail-unread-outline" size={60} color={colors.icon} />
                            <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>No messages yet</Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f9fafb' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#eee', paddingTop: 50 },
    backButton: { flexDirection: 'row', alignItems: 'center' },
    headerTitle: { fontSize: 20, fontWeight: 'bold', marginLeft: 10, color: '#333' },
    refreshButton: { padding: 8, backgroundColor: '#f0fdf4', borderRadius: 8 },
    scrollContent: { padding: 20 },
    section: { marginBottom: 30 },
    sectionTitle: { fontSize: 14, fontWeight: '600', color: '#666', marginBottom: 15, textTransform: 'uppercase', letterSpacing: 1 },
    searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 12, height: 48, borderColor: '#eee', borderWidth: 1 },
    searchIcon: { marginRight: 8 },
    searchInput: { flex: 1, fontSize: 16 },
    userList: { backgroundColor: '#fff', borderRadius: 12, marginTop: 4, borderColor: '#eee', borderWidth: 1, overflow: 'hidden' },
    userItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#f5f5f5', gap: 12 },
    userItemSelected: { backgroundColor: '#f0fdf4' },
    userAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#008751', justifyContent: 'center', alignItems: 'center' },
    avatarText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
    userName: { fontSize: 15, fontWeight: '600', color: '#333' },
    userRole: { fontSize: 12, color: '#666' },
    selectedUserCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0fdf4', padding: 12, borderRadius: 12, marginTop: 12, borderWidth: 1, borderColor: '#008751', gap: 8 },
    toLabel: { fontSize: 14, fontWeight: '600', color: '#008751' },
    selectedUserInfo: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    selectedUserName: { fontSize: 15, fontWeight: 'bold', color: '#008751' },
    messageInputContainer: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 15, gap: 10 },
    messageInput: { flex: 1, backgroundColor: '#fff', borderRadius: 15, padding: 15, fontSize: 15, minHeight: 50, maxHeight: 150, borderWidth: 1, borderColor: '#eee' },
    sendButton: { width: 50, height: 50, borderRadius: 25, backgroundColor: '#008751', justifyContent: 'center', alignItems: 'center', elevation: 2 },
    sendButtonDisabled: { backgroundColor: '#ccc' },
    messageCard: { backgroundColor: '#fff', borderRadius: 16, padding: 15, marginBottom: 12, elevation: 1, position: 'relative' },
    messageHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    messageSender: { fontWeight: 'bold', color: '#333', fontSize: 15 },
    senderRole: { fontSize: 12, color: '#008751', fontWeight: '500', marginTop: 1 },
    messageTime: { fontSize: 11, color: '#999' },
    messageContent: { fontSize: 14, color: '#666', lineHeight: 20 },
    readDot: { position: 'absolute', top: 15, right: 15, width: 8, height: 8, borderRadius: 4, backgroundColor: '#008751' },
    emptyState: { alignItems: 'center', padding: 40, marginTop: 20 },
    emptyStateText: { marginTop: 10, color: '#999', fontSize: 16 },
});
