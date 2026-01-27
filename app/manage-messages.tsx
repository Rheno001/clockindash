import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import {
    getAllUsers,
    getConversationMessages,
    getInboxMessages,
    sendMessage,
    setAuthToken
} from '@/services/api';
import { getToken, getUserId } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function MessageManagementScreen() {
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const { userRole } = useAuth();

    // -- State --
    const [view, setView] = useState<'inbox' | 'chat' | 'new_chat'>('inbox');
    const [loading, setLoading] = useState(false);
    const [myUserId, setMyUserId] = useState<string | null>(null);

    // Data
    const [inboxThreads, setInboxThreads] = useState<any[]>([]);
    const [chatMessages, setChatMessages] = useState<any[]>([]);
    const [users, setUsers] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');

    // Active Chat
    const [activeUser, setActiveUser] = useState<any>(null);
    const [messageContent, setMessageContent] = useState('');
    const [sending, setSending] = useState(false);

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

    // Refs
    const flatListRef = useRef<FlatList>(null);

    // -- Lifecycle --
    useEffect(() => {
        initialize();

        // Poll for inbox updates every 10 seconds
        const inboxInterval = setInterval(fetchInbox, 10000);
        return () => clearInterval(inboxInterval);
    }, []);

    useEffect(() => {
        // Poll for active chat updates every 3 seconds if in chat view
        let chatInterval: any;
        if (view === 'chat' && activeUser) {
            chatInterval = setInterval(() => {
                fetchChat(activeUser.id, false); // false = silent update
            }, 3000);
        }
        return () => {
            if (chatInterval) clearInterval(chatInterval);
        };
    }, [view, activeUser]);

    useEffect(() => {
        // Auto-scroll to bottom only on *initial* load or when user sends message
        if (view === 'chat' && chatMessages.length > 0 && !loading) {
            // Simplified logic
        }
    }, [chatMessages, view]);

    // -- Actions --

    const initialize = async () => {
        setLoading(true);
        const token = await getToken();
        const id = await getUserId();
        setMyUserId(id);
        if (token) setAuthToken(token);
        await fetchInbox();
        setLoading(false);
    };

    const fetchInbox = async () => {
        try {
            const res: any = await getInboxMessages();
            const threads = res.data?.data || res.data || [];
            setInboxThreads(threads);
        } catch (e) {

        }
    };

    const fetchMUsers = async () => {
        setLoading(true);
        try {
            const res: any = await getAllUsers();
            const allUsers = res.data?.data || res.data || [];
            if (Array.isArray(allUsers)) {
                // Filter out self
                setUsers(allUsers.filter((u: any) => u.id !== myUserId));
            }
        } catch (e) {

        } finally {
            setLoading(false);
        }
    };

    const fetchChat = async (userId: string, showLoading = true) => {
        if (showLoading) setLoading(true);
        try {
            const res: any = await getConversationMessages(userId);
            const msgs = res.data?.data || res.data || [];

            // Only update state if different
            setChatMessages(prev => {
                const isDifferent = msgs.length !== prev.length || msgs[msgs.length - 1]?.id !== prev[prev.length - 1]?.id;
                return isDifferent ? msgs : prev;
            });

            // Scroll to bottom on initial load
            if (showLoading && msgs.length > 0) {
                setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 200);
            }
        } catch (e) {

        } finally {
            if (showLoading) setLoading(false);
        }
    };

    const openChat = async (user: any) => {
        setActiveUser(user);
        setView('chat');
        setChatMessages([]);
        await fetchChat(user.id, true);
    };

    const handleSend = async () => {
        if (!messageContent.trim() || !activeUser) return;
        setSending(true);
        const tempId = Date.now().toString();
        const optimisticMsg = {
            id: tempId,
            content: messageContent,
            sender_id: myUserId,
            created_at: new Date().toISOString(),
            isOptimistic: true
        };

        // Optimistic update
        setChatMessages(prev => [...prev, optimisticMsg]);
        const msgToSend = messageContent;
        setMessageContent('');

        try {
            await sendMessage({
                receiver_id: activeUser.id,
                content: msgToSend
            });
            // Refresh real history
            const res: any = await getConversationMessages(activeUser.id);
            const msgs = res.data?.data || res.data || [];
            setChatMessages(msgs);
            fetchInbox();
        } catch (e) {
            triggerAlert("Error", "Message failed to send", "error");
            setChatMessages(prev => prev.filter(m => m.id !== tempId));
        } finally {
            setSending(false);
        }
    };

    const startNewChat = () => {
        fetchMUsers();
        setView('new_chat');
    };

    const getAvatarInitials = (name: string) => {
        return name ? name.substring(0, 2).toUpperCase() : '??';
    };

    const sortedUsers = users.filter(u =>
        u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const renderInboxItem = ({ item }: { item: any }) => {
        const otherUser = item.sender_id === myUserId ? item.receiver : item.sender;
        if (!otherUser) return null;

        return (
            <TouchableOpacity
                style={[styles.threadItem, { backgroundColor: colors.card, borderBottomColor: colors.border }]}
                onPress={() => openChat(otherUser)}
            >
                <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                    <Text style={styles.avatarText}>{getAvatarInitials(otherUser.name)}</Text>
                </View>
                <View style={styles.threadContent}>
                    <View style={styles.threadHeader}>
                        <Text style={[styles.threadName, { color: colors.text }]}>{otherUser.name}</Text>
                        <Text style={[styles.threadTime, { color: colors.textSecondary }]}>
                            {new Date(item.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        </Text>
                    </View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={[styles.threadPreview, { color: colors.textSecondary }]} numberOfLines={1}>
                            {item.sender_id === myUserId ? 'You: ' : ''}{item.content}
                        </Text>
                        {!item.is_read && item.sender_id !== myUserId && (
                            <View style={styles.unreadBadge} />
                        )}
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    const renderMessageBubble = ({ item }: { item: any }) => {
        const isMe = item.sender_id === myUserId;
        const isCEO = userRole === 'CEO';
        const showSenderName = isCEO && !isMe;

        return (
            <View style={[styles.msgRow, isMe ? styles.msgRowMe : styles.msgRowThem]}>
                {!isMe && (
                    <View style={[styles.tinyAvatar, { backgroundColor: colors.border, marginRight: 8 }]}>
                        <Text style={[styles.tinyAvatarText, { color: colors.textSecondary }]}>
                            {item.sender?.name?.[0] || activeUser?.name?.[0] || '?'}
                        </Text>
                    </View>
                )}
                <View style={{ maxWidth: '80%' }}>
                    {showSenderName && (
                        <Text style={{ fontSize: 10, color: colors.textSecondary, marginBottom: 2, marginLeft: 4 }}>
                            {item.sender?.name || 'Unknown'}
                        </Text>
                    )}
                    <View
                        style={[
                            styles.bubble,
                            isMe ? { backgroundColor: colors.primary } : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }
                        ]}
                    >
                        <Text style={[styles.msgText, isMe ? { color: '#fff' } : { color: colors.text }]}>
                            {item.content}
                        </Text>
                        <Text style={[styles.msgTime, isMe ? { color: 'rgba(255,255,255,0.7)' } : { color: colors.textSecondary }]}>
                            {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {item.isOptimistic && ' • Sending...'}
                        </Text>
                    </View>
                </View>
            </View>
        );
    };

    if (view === 'inbox') {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Messages</Text>
                    <TouchableOpacity onPress={() => initialize()}>
                        <Ionicons name="refresh" size={20} color={colors.text} />
                    </TouchableOpacity>
                </View>

                {loading ? (
                    <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 50 }} />
                ) : (
                    <FlatList
                        data={inboxThreads}
                        keyExtractor={(item) => item.id}
                        renderItem={renderInboxItem}
                        contentContainerStyle={styles.listContent}
                        ListEmptyComponent={
                            <View style={styles.emptyState}>
                                <Ionicons name="chatbubbles-outline" size={64} color={colors.border} />
                                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No messages yet</Text>
                                <TouchableOpacity style={[styles.startBtn, { backgroundColor: colors.primary }]} onPress={startNewChat}>
                                    <Text style={styles.startBtnText}>Start a Conversation</Text>
                                </TouchableOpacity>
                            </View>
                        }
                    />
                )}

                <TouchableOpacity
                    style={[styles.fab, { backgroundColor: colors.primary }]}
                    onPress={startNewChat}
                >
                    <Ionicons name="create-outline" size={28} color="#fff" />
                </TouchableOpacity>
                <AlertComponent />
            </SafeAreaView>
        );
    }

    if (view === 'new_chat') {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => setView('inbox')} style={styles.headerBtn}>
                        <Ionicons name="close" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>New Message</Text>
                    <View style={{ width: 24 }} />
                </View>

                <View style={[styles.searchBar, { backgroundColor: colors.card }]}>
                    <Ionicons name="search" size={20} color={colors.textSecondary} style={{ marginRight: 8 }} />
                    <TextInput
                        style={[styles.searchInput, { color: colors.text }]}
                        placeholder="Search colleagues..."
                        placeholderTextColor={colors.textSecondary}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoFocus
                    />
                </View>

                {loading ? (
                    <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
                ) : (
                    <FlatList
                        data={sortedUsers}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={[styles.userItem, { borderBottomColor: colors.border }]}
                                onPress={() => openChat(item)}
                            >
                                <View style={[styles.avatar, { backgroundColor: colors.border }]}>
                                    <Text style={[styles.avatarText, { color: colors.textSecondary }]}>
                                        {getAvatarInitials(item.name)}
                                    </Text>
                                </View>
                                <View>
                                    <Text style={[styles.userName, { color: colors.text }]}>{item.name}</Text>
                                    <Text style={[styles.userRole, { color: colors.textSecondary }]}>
                                        {item.role || 'Staff'} {item.branchName ? `• ${item.branchName}` : ''}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        )}
                    />
                )}
                <AlertComponent />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            <KeyboardAvoidingView
                style={[styles.container, { backgroundColor: colors.background }]}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
            >
                <View style={[styles.chatHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity onPress={() => setView('inbox')} style={styles.headerBtn}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <View style={styles.headerInfo}>
                        <Text style={[styles.headerName, { color: colors.text }]}>{activeUser?.name || 'Chat'}</Text>
                        {activeUser?.role && <Text style={[styles.headerStatus, { color: colors.textSecondary }]}>{activeUser.role}</Text>}
                    </View>
                    <View style={{ width: 24 }} />
                </View>

                {loading ? (
                    <View style={styles.loadingContainer}>
                        <ActivityIndicator size="large" color={colors.primary} />
                    </View>
                ) : (
                    <FlatList
                        ref={flatListRef}
                        data={chatMessages}
                        keyExtractor={(item) => item.id}
                        renderItem={renderMessageBubble}
                        contentContainerStyle={styles.chatList}
                        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
                    />
                )}

                <View style={[styles.inputContainer, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
                    <TextInput
                        style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                        placeholder="Type a message..."
                        placeholderTextColor={colors.textSecondary}
                        value={messageContent}
                        onChangeText={setMessageContent}
                        multiline
                    />
                    <TouchableOpacity
                        style={[styles.sendBtn, { backgroundColor: colors.primary }, (!messageContent.trim()) && { opacity: 0.5 }]}
                        onPress={handleSend}
                        disabled={!messageContent.trim() || sending}
                    >
                        {sending ? (
                            <ActivityIndicator color="#fff" size="small" />
                        ) : (
                            <Ionicons name="send" size={20} color="#fff" />
                        )}
                    </TouchableOpacity>
                </View>
                <AlertComponent />
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        elevation: 2,
    },
    chatHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingBottom: 10,
        borderBottomWidth: 1,
        elevation: 2,
    },
    headerBtn: { padding: 8 },
    headerTitle: { fontSize: 20, fontWeight: '700' },
    headerInfo: { flex: 1, alignItems: 'center' },
    headerName: { fontSize: 16, fontWeight: '700' },
    headerStatus: { fontSize: 12 },
    listContent: { paddingBottom: 100 },
    threadItem: { flexDirection: 'row', padding: 16, borderBottomWidth: 0.5, alignItems: 'center' },
    avatar: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
    threadContent: { flex: 1 },
    threadHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    threadName: { fontSize: 16, fontWeight: '600' },
    threadTime: { fontSize: 12 },
    threadPreview: { fontSize: 14, flex: 1 },
    unreadBadge: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#10b981', marginLeft: 8 },
    emptyState: { alignItems: 'center', marginTop: 100, padding: 20 },
    emptyText: { fontSize: 16, marginTop: 16, marginBottom: 24 },
    startBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
    startBtnText: { color: '#fff', fontWeight: '600' },
    fab: {
        position: 'absolute',
        bottom: 24,
        right: 24,
        width: 56,
        height: 56,
        borderRadius: 28,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    searchBar: { padding: 16, flexDirection: 'row', alignItems: 'center' },
    searchInput: { flex: 1, fontSize: 16 },
    userItem: { flexDirection: 'row', padding: 16, borderBottomWidth: 0.5, alignItems: 'center' },
    userName: { fontSize: 16, fontWeight: '600' },
    userRole: { fontSize: 13 },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    chatList: { padding: 16 },
    msgRow: { flexDirection: 'row', marginBottom: 16, maxWidth: '80%' },
    msgRowMe: { alignSelf: 'flex-end', justifyContent: 'flex-end' },
    msgRowThem: { alignSelf: 'flex-start' },
    tinyAvatar: { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center', alignSelf: 'flex-end', marginBottom: 4 },
    tinyAvatarText: { fontSize: 10, fontWeight: '700' },
    bubble: { padding: 12, borderRadius: 16 },
    msgText: { fontSize: 15, lineHeight: 20 },
    msgTime: { fontSize: 10, marginTop: 4, alignSelf: 'flex-end' },
    inputContainer: { flexDirection: 'row', padding: 12, alignItems: 'flex-end', borderTopWidth: 1 },
    input: { flex: 1, borderRadius: 20, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10, maxHeight: 100, marginRight: 10, fontSize: 15 },
    sendBtn: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
});
