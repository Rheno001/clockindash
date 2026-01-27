import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { api } from '@/services/api';
import { getToken, getUserId } from '@/services/auth';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Dimensions,
    FlatList,
    Modal,
    Pressable,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// ===== INTERFACES =====
interface User {
    id: string;
    name: string;
    email: string;
    role?: string;
    branch_id?: string;
    branch?: { id: string; name: string; };
}

interface Branch {
    id: string;
    name: string;
}

interface Ticket {
    id: string;
    title: string;
    description: string;
    severity: number;
    status: 'OPEN' | 'RESOLVED' | 'CONTESTED' | 'VOIDED';
    target_name: string;
    issuer_name: string;
    created_at?: string;
    target_user?: any;
    target_user_id?: string;
    issuer?: any;
    is_anonymous?: boolean;
    contest_note?: string;
    resolution_note?: string;
}

const { width } = Dimensions.get('window');

// ===== TEMPLATES =====
const FILLING_TEMPLATES = {
    CEO: [
        { title: "Strategic Resource Allocation", description: "Review and reallocate capital resources for Q1 expansion.", severity: 10, category: "Strategy" },
        { title: "Annual Performance Review", description: "Finalize performance metrics for executive leadership team.", severity: 10, category: "Human Resources" },
        { title: "Global Compliance Audit", description: "Audit international branches for regulatory adherence.", severity: 5, category: "Legal" },
    ],
    ME_QC: [
        { title: "Production Quality Check", description: "Mandatory quality inspection on assembly line A12.", severity: 10, category: "Quality" },
        { title: "Safety Protocol Update", description: "Distribute updated workshop safety manual to all supervisors.", severity: 10, category: "Safety" },
        { title: "Tool Calibration Log", description: "Ensure all precision tools are calibrated to ISO standards.", severity: 5, category: "Maintenance" },
    ],
    COMPLIANCE: [
        { title: "Dress Code Violation", description: "Professional attire required. External jackets/sweaters must be company-approved.", severity: 10, category: "Compliance" },
        { title: "Late Resumption", description: "Consistent failure to meet the 8:00 AM clock-in deadline.", severity: 5, category: "HR" },
        { title: "Data Security Check", description: "Leaving workstations unlocked while away is a breach of policy.", severity: 10, category: "Security" },
    ],
};

const ALJARA_FALLBACK = {
    "id": "0c215718-d88f-4fa9-90b3-7eabd13f4843",
    "email": "aljara@gmail.com",
    "name": "Aljara",
    "role": "GENERAL_STAFF",
    "branch_id": "92633547-1739-41b5-a16d-ae3b5f38ff50",
    "branch": { "id": "92633547-1739-41b5-a16d-ae3b5f38ff50", "name": "Abuja Lubge Branch Main" }
};

function getStatusColor(status: string | undefined, colors: any) {
    if (!status) return colors.textSecondary;
    switch (status?.toUpperCase()) {
        case 'OPEN': return '#f59e0b'; // Amber
        case 'RESOLVED': return '#10b981'; // Emerald
        case 'CONTESTED': return '#ef4444'; // Red
        case 'VOIDED': return '#6b7280'; // Gray
        default: return colors.textSecondary;
    }
}

function getSeverityLabel(severity: number): string {
    if (severity >= 20) return 'CRITICAL';
    if (severity >= 10) return 'HIGH';
    if (severity >= 5) return 'MEDIUM';
    return 'LOW';
}

export default function TicketManagementScreen() {
    const { colors, actualTheme } = useTheme();
    const { userRole } = useAuth();
    const router = useRouter();

    // ===== STATE =====
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [users, setUsers] = useState<User[]>([]);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [myUserId, setMyUserId] = useState<string | null>(null);

    // UI State
    const [isFetching, setIsFetching] = useState(true);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [creating, setCreating] = useState(false);
    const [responding, setResponding] = useState(false);
    const [activeTab, setActiveTab] = useState<'view' | 'create'>('view');

    // Modals
    const [showTicketModal, setShowTicketModal] = useState(false);
    const [showResponseModal, setShowResponseModal] = useState(false);
    const [showBranchModal, setShowBranchModal] = useState(false);
    const [viewTicket, setViewTicket] = useState<Ticket | null>(null);
    const [responseTicket, setResponseTicket] = useState<Ticket | null>(null);

    // Filters
    const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
    const [expandedBranch, setExpandedBranch] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('ALL');

    // Form
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [severity, setSeverity] = useState(5);
    const [isAnonymous, setIsAnonymous] = useState(false);
    const [contestNote, setContestNote] = useState('');

    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalTickets, setTotalTickets] = useState(0);

    // Custom Alert State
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

    const AlertPortal = () => (
        <CustomAlert
            visible={alertConfig.visible}
            title={alertConfig.title}
            message={alertConfig.message}
            type={alertConfig.type}
            buttons={alertConfig.buttons}
            onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
        />
    );

    const hasFetched = React.useRef(false);

    // ===== HELPER FUNCTIONS =====
    const tryCall = async (method: 'get' | 'post' | 'put', url: string, payload: any = null): Promise<any | null> => {
        const token = await getToken();
        if (!token) throw new Error("No authentication token");

        try {
            const config = { headers: { Authorization: `Bearer ${token}` }, timeout: 10000 };
            const res = method === 'get'
                ? await api.get(url, config)
                : method === 'put'
                    ? await api.put(url, payload, config)
                    : await api.post(url, payload, config);
            return res;
        } catch (e: any) {
            console.warn(`API Fail ${url}:`, e.message);
            throw e;
        }
    };

    const findArray = (obj: any): any[] => {
        if (!obj) return [];
        if (Array.isArray(obj)) return obj;
        if (obj.data !== undefined) {
            if (Array.isArray(obj.data)) return obj.data;
            if (obj.data.data !== undefined && Array.isArray(obj.data.data)) return obj.data.data;
        }
        if (obj.employees) return Array.isArray(obj.employees) ? obj.employees : (obj.employees.data || []);
        if (obj.users) return Array.isArray(obj.users) ? obj.users : (obj.users.data || []);
        if (obj.records && Array.isArray(obj.records)) return obj.records;
        return [];
    };

    // ===== DATA FETCHING =====
    const initializeScreen = async (force: boolean = false) => {
        if (hasFetched.current && !force) return;
        hasFetched.current = true;

        setIsFetching(true);
        try {
            // Get User ID
            let uid = await getUserId();
            if (!uid) {
                // Determine ID if not stored locally
                try {
                    const meRes = await tryCall('get', '/api/lookups/users/me');
                    uid = meRes?.data?.id || meRes?.data?.data?.id;
                } catch (e) { }
            }
            setMyUserId(uid);

            await fetchTickets(1);
            if (userRole && ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole)) {
                await fetchUsers();
            }
        } catch (e) {
            console.error("Init error:", e);
        } finally {
            setIsFetching(false);
        }
    };

    const fetchTickets = async (page: number = currentPage) => {
        try {
            const token = await getToken();
            if (!token) return;

            const response = await api.get(`/api/tickets?page=${page}&limit=20`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            const data = response.data;
            const list = Array.isArray(data) ? data : (data?.data || []);

            setTickets(list.map((t: any) => ({
                ...t,
                target_name: t.target_user?.name || 'Staff Member',
                issuer_name: t.is_anonymous ? 'Anonymous' : (t.issuer?.name || 'Administrator'),
            })));

            setCurrentPage(data.page || page);
            setTotalPages(data.totalPages || 1);
            setTotalTickets(data.total || list.length);
        } catch (e: any) {
            console.error("Ticket fetch failed:", e.message);
            setTickets([]);
        }
    };

    const fetchUsers = async () => {
        try {
            setLoadingUsers(true);
            let discoveredBranches: Branch[] = [];

            try {
                const branchRes = await tryCall('get', '/api/lookups/branches', null);
                if (branchRes) discoveredBranches = findArray(branchRes.data);
            } catch (e) {
                try {
                    const branchRes = await tryCall('get', '/api/branches', null);
                    if (branchRes) discoveredBranches = findArray(branchRes.data);
                } catch (e2) { }
            }
            setBranches(discoveredBranches);

            let currentList: User[] = [];
            const seenIds = new Set<string>();

            const mergeUsers = (newUsers: User[]) => {
                newUsers.forEach(u => {
                    if (u && u.id && !seenIds.has(u.id)) {
                        seenIds.add(u.id);
                        currentList.push(u);
                    }
                });
            };

            try {
                const usersResponse = await tryCall('get', '/api/lookups/users', null);
                if (usersResponse?.data) mergeUsers(findArray(usersResponse.data));
            } catch (e) {
                try {
                    const usersResponse = await tryCall('get', '/api/users', null);
                    if (usersResponse?.data) mergeUsers(findArray(usersResponse.data));
                } catch (e2) { }
            }

            if (discoveredBranches.length > 0) {
                await Promise.all(discoveredBranches.map(async (branch) => {
                    try {
                        const empRes = await tryCall('get', `/api/branches/${branch.id}/employees`, null);
                        if (empRes?.data) {
                            const employees = findArray(empRes.data);
                            const mapped = employees.map(e => ({ ...e, branch_id: branch.id, branch: { id: branch.id, name: branch.name } }));
                            mergeUsers(mapped);
                        }
                    } catch (e) { }
                }));
            }

            mergeUsers([ALJARA_FALLBACK as any]);
            setUsers(currentList.filter(u => u && (u.id || u.name || u.email)));
        } catch (err) {
            console.error("fetchUsers error:", err);
        } finally {
            setLoadingUsers(false);
        }
    };

    // ===== TICKET ACTIONS =====
    const handleCreateTicket = async (template?: any, silent: boolean = false): Promise<boolean> => {
        if (!selectedUser) {
            if (!silent) triggerAlert("Assignment Required", "Please select a staff member.", "warning");
            return false;
        }

        if (selectedUser.role && ['CEO', 'ME_QC'].includes(selectedUser.role)) {
            if (!silent) triggerAlert("Action Forbidden", `Cannot issue tickets to ${selectedUser.role}.`, "error");
            return false;
        }

        try {
            if (!silent) setCreating(true);

            const payload = template ? {
                ...template,
                target_user_id: selectedUser.id,
                is_anonymous: false
            } : {
                title: title.trim(),
                description: description.trim(),
                severity: severity,
                target_user_id: selectedUser.id,
                is_anonymous: isAnonymous
            };

            const response = await tryCall('post', '/api/tickets', payload);

            if (response?.data?.status === 'success') {
                if (!silent) {
                    triggerAlert("Ticket Issued", `Successfully created ticket for ${selectedUser.name}`, "success");
                    if (!template) {
                        setTitle('');
                        setDescription('');
                        setSeverity(5);
                        setIsAnonymous(false);
                    }
                    fetchTickets(1);
                }
                return true;
            } else {
                if (!silent) triggerAlert("Creation Error", response?.data?.message || "Server error", "error");
                return false;
            }
        } catch (e: any) {
            if (!silent) triggerAlert("Creation Error", e.response?.data?.message || e.message || "Unknown error", "error");
            return false;
        } finally {
            if (!silent) setCreating(false);
        }
    };

    const handleRespondToTicket = async (action: 'ACKNOWLEDGE' | 'CONTEST' | 'RESOLVE' | 'VOID', ticketOverride?: Ticket) => {
        // Use ticketOverride if provided (for admin actions), otherwise use responseTicket
        const ticket = ticketOverride || responseTicket;

        console.log(`[Ticket Action] Initiating ${action} for ticket: ${ticket?.id}`);

        if (!ticket) {
            console.error('[Ticket Action] No ticket target found');
            triggerAlert("Error", "No ticket target selected.", "error");
            return;
        }

        try {
            setResponding(true);
            const token = await getToken();
            if (!token) {
                triggerAlert("Auth Error", "Session expired. Please log in again.", "error");
                return;
            }
            api.defaults.headers.common["Authorization"] = `Bearer ${token}`;

            const payload: any = { action };
            if (action === 'CONTEST' && contestNote.trim()) {
                payload.contest_note = contestNote.trim();
            } else if (action === 'CONTEST' && !contestNote.trim()) {
                triggerAlert("Contest Note Required", "Please provide a reason for contesting this ticket.", "warning");
                return;
            }

            console.log(`[Ticket] Calling API: PUT /api/tickets/${ticket.id}/respond with action: ${action}`);
            const response = await api.put(`/api/tickets/${ticket.id}/respond`, payload);
            console.log(`[Ticket] API Success: ${response.status}`, response.data);

            if (response?.data?.status === 'success' || response?.status === 200 || response?.status === 204) {
                triggerAlert(
                    "Success",
                    action === 'ACKNOWLEDGE'
                        ? `Ticket acknowledged. Score deducted.`
                        : action === 'CONTEST'
                            ? "Ticket contested. HR notified."
                            : action === 'RESOLVE'
                                ? "Ticket resolved/upheld."
                                : "Ticket voided/dismissed.",
                    "success"
                );
                setShowResponseModal(false);
                setShowTicketModal(false);
                setResponseTicket(null);
                setViewTicket(null);
                setContestNote('');
                fetchTickets(currentPage);
            } else {
                triggerAlert("Response Error", response?.data?.message || "Server error", "error");
            }
        } catch (e: any) {
            console.error('[Ticket] Response error:', e);
            const errorMsg = e.response?.data?.message || e.response?.data?.error || e.message || "Unknown error";
            triggerAlert("Response Error", errorMsg, "error");
        } finally {
            setResponding(false);
        }
    };

    // ===== EFFECTS =====
    useEffect(() => {
        initializeScreen();
    }, [userRole]);

    useEffect(() => {
        return () => { hasFetched.current = false; };
    }, [userRole]);

    // ===== FILTERING =====
    const filteredByBranch = selectedBranch
        ? users.filter(u => {
            const userBId = u.branch_id || u.branch?.id;
            return (userBId === selectedBranch.id || u.branch?.name === selectedBranch.name) && !(u.role && ['CEO', 'ME_QC'].includes(u.role));
        })
        : users.filter(u => !(u.role && ['CEO', 'ME_QC'].includes(u.role)));

    const currentUsers = filteredByBranch.filter(u =>
        (u.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const groupedUsers = currentUsers.reduce((acc: { [key: string]: User[] }, user: User) => {
        let branchName = user.branch?.name;
        if (!branchName && user.branch_id) {
            const br = branches.find(b => b.id === user.branch_id);
            if (br) branchName = br.name;
        }
        const finalName = branchName || 'Other / HQ Staff';
        if (!acc[finalName]) acc[finalName] = [];
        acc[finalName].push(user);
        return acc;
    }, {});

    const filteredTickets = statusFilter === 'ALL'
        ? tickets
        : tickets.filter(t => t.status === statusFilter);

    // Roles Logic
    // CEO, ME_QC, ADMIN, MANAGER, DEPARTMENT_HEAD, HOD are management
    const isManagement = userRole && ['CEO', 'ME_QC', 'ADMIN', 'MANAGER', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole);
    // Only CEO/ME_QC/ADMIN are super admins who can resolve disputes
    const isSuperAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
                    <Ionicons name="chevron-back" size={28} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Ticket Management</Text>
                    <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>
                        {isManagement ? 'Operations Control' : 'My Tickets'}
                    </Text>
                </View>
                <TouchableOpacity onPress={() => initializeScreen(true)} style={[styles.refreshIcon, { backgroundColor: colors.background }]}>
                    {isFetching ? (
                        <ActivityIndicator size="small" color={colors.text} />
                    ) : (
                        <Ionicons name="sync" size={22} color={colors.text} />
                    )}
                </TouchableOpacity>
            </View>

            {/* Tabs */}
            <View style={[styles.tabBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity
                    onPress={() => setActiveTab('view')}
                    style={[styles.tabItem, activeTab === 'view' && { borderBottomColor: colors.primary }]}
                >
                    <Ionicons name="list" size={20} color={activeTab === 'view' ? colors.primary : colors.textSecondary} />
                    <Text style={[styles.tabText, { color: activeTab === 'view' ? colors.primary : colors.textSecondary }]}>
                        {isManagement ? 'All Tickets' : 'My Tickets'}
                    </Text>
                </TouchableOpacity>
                {isManagement && (
                    <TouchableOpacity
                        onPress={() => setActiveTab('create')}
                        style={[styles.tabItem, activeTab === 'create' && { borderBottomColor: colors.primary }]}
                    >
                        <Ionicons name="add-circle" size={20} color={activeTab === 'create' ? colors.primary : colors.textSecondary} />
                        <Text style={[styles.tabText, { color: activeTab === 'create' ? colors.primary : colors.textSecondary }]}>Issue Ticket</Text>
                    </TouchableOpacity>
                )}
            </View>

            <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
                {activeTab === 'view' ? (
                    <View style={styles.section}>
                        {/* Status Filter */}
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                            {['ALL', 'OPEN', 'RESOLVED', 'CONTESTED', 'VOIDED'].map(status => (
                                <TouchableOpacity
                                    key={status}
                                    onPress={() => setStatusFilter(status)}
                                    style={[
                                        styles.filterChip,
                                        {
                                            backgroundColor: statusFilter === status ? colors.primary : colors.card,
                                            borderColor: statusFilter === status ? colors.primary : colors.border
                                        }
                                    ]}
                                >
                                    <Text style={[styles.filterChipText, { color: statusFilter === status ? '#fff' : colors.text }]}>
                                        {status}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <View style={styles.sectionHeader}>
                            <Text style={[styles.sectionTitle, { color: colors.text }]}>Tickets</Text>
                            <View style={[styles.countBadge, { backgroundColor: colors.primaryBackground }]}>
                                <Text style={[styles.countText, { color: colors.primary }]}>{filteredTickets.length}</Text>
                            </View>
                        </View>

                        {isFetching ? (
                            <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 50 }} />
                        ) : filteredTickets.length > 0 ? (
                            <>
                                {filteredTickets.map((ticket, idx) => (
                                    <Pressable
                                        key={ticket.id || idx}
                                        style={({ pressed }: { pressed: boolean }) => [
                                            styles.ticketCard,
                                            {
                                                backgroundColor: colors.card,
                                                borderColor: colors.border,
                                                opacity: pressed ? 0.7 : 1
                                            }
                                        ]}
                                        onPress={() => {
                                            setViewTicket(ticket);
                                            setShowTicketModal(true);
                                        }}
                                    >
                                        <View style={[styles.cardAccent, { backgroundColor: getStatusColor(ticket.status, colors) }]} />
                                        <View style={styles.cardMain}>
                                            <View style={styles.cardRow}>
                                                <Text style={[styles.ticketTitle, { color: colors.text }]} numberOfLines={1}>{ticket.title}</Text>
                                                <View style={[styles.statusTag, { backgroundColor: getStatusColor(ticket.status, colors) + '20' }]}>
                                                    <Text style={[styles.statusTagText, { color: getStatusColor(ticket.status, colors) }]}>{ticket.status}</Text>
                                                </View>
                                            </View>
                                            <Text style={[styles.ticketDesc, { color: colors.textSecondary }]} numberOfLines={2}>{ticket.description}</Text>

                                            <View style={[styles.participantsContainer, { borderTopColor: colors.border }]}>
                                                <View style={styles.participant}>
                                                    <View style={[styles.miniAvatar, { backgroundColor: colors.primaryBackground }]}>
                                                        <Text style={[styles.miniAvatarText, { color: colors.primary }]}>To</Text>
                                                    </View>
                                                    <Text style={[styles.participantName, { color: colors.text }]} numberOfLines={1}>{ticket.target_name}</Text>
                                                </View>
                                                <View style={[styles.participantDivider, { backgroundColor: colors.border }]} />
                                                <View style={styles.participant}>
                                                    <View style={[styles.miniAvatar, { backgroundColor: colors.background }]}>
                                                        <Text style={[styles.miniAvatarText, { color: colors.textSecondary }]}>By</Text>
                                                    </View>
                                                    <Text style={[styles.participantName, { color: colors.text }]} numberOfLines={1}>{ticket.issuer_name}</Text>
                                                </View>
                                            </View>

                                            <View style={styles.cardFooter}>
                                                <View style={[styles.assignedBadge, { backgroundColor: colors.background }]}>
                                                    <MaterialCommunityIcons name="alert-octagon" size={12} color={colors.textSecondary} />
                                                    <Text style={[styles.assignedText, { color: colors.textSecondary }]}>{getSeverityLabel(ticket.severity)}</Text>
                                                </View>
                                                <Text style={[styles.ticketDate, { color: colors.textSecondary }]}>
                                                    {ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : '--'}
                                                </Text>
                                            </View>
                                        </View>
                                        <View style={styles.cardAction}>
                                            <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                                        </View>
                                    </Pressable>
                                ))}

                                {/* Pagination */}
                                {totalPages > 1 && (
                                    <View style={styles.paginationContainer}>
                                        <TouchableOpacity
                                            disabled={currentPage === 1}
                                            onPress={() => fetchTickets(currentPage - 1)}
                                            style={[styles.paginationButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                                        >
                                            <Ionicons name="chevron-back" size={20} color={currentPage === 1 ? colors.border : colors.text} />
                                        </TouchableOpacity>
                                        <Text style={[styles.paginationText, { color: colors.text }]}>
                                            Page {currentPage} of {totalPages}
                                        </Text>
                                        <TouchableOpacity
                                            disabled={currentPage === totalPages}
                                            onPress={() => fetchTickets(currentPage + 1)}
                                            style={[styles.paginationButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                                        >
                                            <Ionicons name="chevron-forward" size={20} color={currentPage === totalPages ? colors.border : colors.text} />
                                        </TouchableOpacity>
                                    </View>
                                )}
                            </>
                        ) : (
                            <View style={styles.emptyContainer}>
                                <MaterialCommunityIcons name="ticket-outline" size={64} color={colors.icon} />
                                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No tickets found</Text>
                            </View>
                        )}
                    </View>
                ) : (
                    <View style={styles.creationSection}>
                        {/* Staff Selection */}
                        <View style={[styles.stepCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={styles.stepHeader}>
                                <View style={[styles.stepCircle, { backgroundColor: colors.primaryBackground }]}>
                                    <Text style={[styles.stepNumber, { color: colors.primary }]}>1</Text>
                                </View>
                                <Text style={[styles.stepTitle, { color: colors.text }]}>Select Staff Member</Text>
                            </View>

                            <TouchableOpacity style={[styles.selectorButton, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={() => setShowBranchModal(true)}>
                                <Ionicons name="business" size={20} color={colors.primary} />
                                <Text style={[styles.selectorButtonText, { color: colors.text }]}>
                                    {selectedBranch?.name || "Filter by Branch (Optional)"}
                                </Text>
                                <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
                            </TouchableOpacity>

                            <View style={[styles.searchContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <Ionicons name="search" size={20} color={colors.icon} />
                                <TextInput
                                    style={[styles.searchInput, { color: colors.text }]}
                                    placeholder="Search members..."
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholderTextColor={colors.textSecondary}
                                />
                                {searchQuery.length > 0 && (
                                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                                        <Ionicons name="close-circle" size={18} color={colors.icon} />
                                    </TouchableOpacity>
                                )}
                            </View>

                            {loadingUsers ? (
                                <ActivityIndicator color={colors.primary} style={{ padding: 20 }} />
                            ) : (
                                <View style={styles.staffGrid}>
                                    {Object.entries(groupedUsers).length > 0 ? Object.entries(groupedUsers).map(([branchName, branchUsers]: [string, User[]]) => (
                                        <View key={branchName} style={styles.branchStack}>
                                            <TouchableOpacity
                                                onPress={() => setExpandedBranch(expandedBranch === branchName ? null : branchName)}
                                                style={[styles.branchHeader, { backgroundColor: colors.primaryBackground }]}
                                            >
                                                <Text style={[styles.branchHeaderText, { color: colors.primary }]}>{branchName} ({branchUsers.length})</Text>
                                                <Ionicons name={(expandedBranch === branchName || selectedBranch) ? "chevron-up" : "chevron-down"} size={16} color={colors.primary} />
                                            </TouchableOpacity>
                                            {(expandedBranch === branchName || selectedBranch) && (
                                                <View style={styles.userList}>
                                                    {branchUsers.map((user: User) => (
                                                        <TouchableOpacity
                                                            key={user.id}
                                                            style={[
                                                                styles.userChip,
                                                                { backgroundColor: colors.background, borderColor: colors.border },
                                                                selectedUser?.id === user.id && { backgroundColor: colors.primary, borderColor: colors.primary }
                                                            ]}
                                                            onPress={() => setSelectedUser(user)}
                                                        >
                                                            <View style={[styles.userChipIcon, { backgroundColor: colors.card }]}>
                                                                <Text style={[styles.userInitial, { color: colors.text }]}>{user.name?.charAt(0).toUpperCase() || '?'}</Text>
                                                            </View>
                                                            <Text style={[
                                                                styles.userChipName,
                                                                { color: colors.text },
                                                                selectedUser?.id === user.id && styles.userChipNameActive
                                                            ]}>
                                                                {user.name || user.email}
                                                            </Text>
                                                            {selectedUser?.id === user.id && <Ionicons name="checkmark-circle" size={16} color="#fff" />}
                                                        </TouchableOpacity>
                                                    ))}
                                                </View>
                                            )}
                                        </View>
                                    )) : (
                                        <View style={styles.emptyContainer}>
                                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No staff members found</Text>
                                            <TouchableOpacity onPress={fetchUsers} style={{ marginTop: 10 }}>
                                                <Text style={{ color: colors.primary, fontWeight: 'bold' }}>Retry</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            )}
                        </View>

                        {/* Templates */}
                        {selectedUser && (
                            <View style={[styles.stepCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <View style={styles.stepHeader}>
                                    <View style={[styles.stepCircle, { backgroundColor: colors.primaryBackground }]}>
                                        <Text style={[styles.stepNumber, { color: colors.primary }]}>2</Text>
                                    </View>
                                    <Text style={[styles.stepTitle, { color: colors.text }]}>Quick Templates</Text>
                                </View>

                                <View style={styles.fillingGrid}>
                                    {Object.entries(FILLING_TEMPLATES).map(([role, templates]) => (
                                        <View key={role} style={styles.roleGroup}>
                                            <View style={styles.roleHeaderRow}>
                                                <Text style={[styles.roleLabel, { color: colors.textSecondary }]}>{role}</Text>
                                                <TouchableOpacity
                                                    style={[styles.batchFillButton, { backgroundColor: colors.primaryBackground, borderColor: colors.primary }]}
                                                    onPress={async () => {
                                                        if (!selectedUser) return;
                                                        triggerAlert("Batch Issue", `Issue all ${templates.length} ${role} tickets to ${selectedUser.name}?`, "confirm", [
                                                            { text: "Cancel", style: "cancel" },
                                                            {
                                                                text: "Issue All",
                                                                onPress: async () => {
                                                                    setCreating(true);
                                                                    let count = 0;
                                                                    for (const t of templates) {
                                                                        const ok = await handleCreateTicket(t, true);
                                                                        if (ok) count++;
                                                                    }
                                                                    setCreating(false);
                                                                    if (count > 0) {
                                                                        triggerAlert("Success", `Issued ${count} tickets to ${selectedUser.name}`, "success");
                                                                        fetchTickets(1);
                                                                    } else {
                                                                        triggerAlert("Failed", "Could not issue tickets", "error");
                                                                    }
                                                                }
                                                            }
                                                        ]);
                                                    }}
                                                >
                                                    <Ionicons name="flash" size={12} color={colors.primary} />
                                                    <Text style={[styles.batchFillText, { color: colors.primary }]}>Batch</Text>
                                                </TouchableOpacity>
                                            </View>
                                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                                                {templates.map((tpl, i) => (
                                                    <TouchableOpacity
                                                        key={i}
                                                        style={[styles.fillingCard, { backgroundColor: colors.background, borderColor: colors.border }]}
                                                        onPress={() => handleCreateTicket(tpl)}
                                                        disabled={creating}
                                                    >
                                                        <View style={[styles.priorityTag, { backgroundColor: tpl.severity >= 10 ? '#ef4444' : '#f59e0b' }]} />
                                                        <Text style={[styles.fillingCardTitle, { color: colors.text }]}>{tpl.title}</Text>
                                                        <Text style={[styles.fillingCardCat, { color: colors.primary }]}>{tpl.category}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </ScrollView>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        )}

                        {/* Manual Form */}
                        <View style={[styles.stepCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <View style={[styles.stepHeader, { marginBottom: 15 }]}>
                                <View style={[styles.stepCircle, { backgroundColor: colors.primaryBackground }]}>
                                    <Text style={[styles.stepNumber, { color: colors.primary }]}>{selectedUser ? 3 : 2}</Text>
                                </View>
                                <Text style={[styles.stepTitle, { color: colors.text }]}>Manual Ticket</Text>
                            </View>

                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                placeholder="Title"
                                value={title}
                                onChangeText={setTitle}
                                placeholderTextColor={colors.textSecondary}
                            />
                            <TextInput
                                style={[styles.input, styles.textArea, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                placeholder="Description..."
                                value={description}
                                onChangeText={setDescription}
                                multiline
                                placeholderTextColor={colors.textSecondary}
                            />

                            <Text style={[styles.label, { color: colors.text }]}>Severity</Text>
                            <View style={styles.priorityRow}>
                                {[{ label: 'LOW', value: 1 }, { label: 'MEDIUM', value: 5 }, { label: 'HIGH', value: 10 }, { label: 'CRITICAL', value: 20 }].map(s => (
                                    <TouchableOpacity
                                        key={s.value}
                                        onPress={() => setSeverity(s.value)}
                                        style={[
                                            styles.pSelect,
                                            { borderColor: colors.border },
                                            severity === s.value && { backgroundColor: colors.primary, borderColor: colors.primary }
                                        ]}
                                    >
                                        <Text style={[styles.pSelectText, { color: colors.textSecondary }, severity === s.value && { color: '#fff' }]}>
                                            {s.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <TouchableOpacity
                                style={[styles.anonymousToggle, { backgroundColor: colors.background, borderColor: colors.border }]}
                                onPress={() => setIsAnonymous(!isAnonymous)}
                            >
                                <Ionicons name={isAnonymous ? "checkbox" : "square-outline"} size={24} color={colors.primary} />
                                <Text style={[styles.anonymousText, { color: colors.text }]}>Issue Anonymously (Whistleblowing)</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.submitButton, { backgroundColor: colors.primary }, (!selectedUser || !title || creating) && styles.submitButtonDisabled]}
                                onPress={() => handleCreateTicket()}
                                disabled={!selectedUser || !title || creating}
                            >
                                {creating ? <ActivityIndicator color="#fff" /> : (
                                    <>
                                        <Text style={styles.submitButtonText}>Issue Ticket</Text>
                                        <Ionicons name="paper-plane" size={18} color="#fff" />
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </ScrollView>

            {/* Branch Modal */}
            <Modal visible={showBranchModal} transparent animationType="fade" statusBarTranslucent={true}>
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Select Branch</Text>
                            <TouchableOpacity onPress={() => setShowBranchModal(false)}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={[{ name: 'All Branches', id: 'all' }, ...branches]}
                            keyExtractor={(_, i) => i.toString()}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[styles.modalOption, { borderBottomColor: colors.border }]}
                                    onPress={() => {
                                        setSelectedBranch(item.id !== 'all' ? item as Branch : null);
                                        setShowBranchModal(false);
                                    }}
                                >
                                    <Text style={[
                                        styles.modalOptionText,
                                        { color: colors.textSecondary },
                                        (selectedBranch?.id === item.id || (!selectedBranch && item.id === 'all')) && { color: colors.primary, fontWeight: '700' }
                                    ]}>
                                        {item.name}
                                    </Text>
                                    {(selectedBranch?.id === item.id || (!selectedBranch && item.id === 'all')) && (
                                        <Ionicons name="checkmark" size={20} color={colors.primary} />
                                    )}
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </View>
            </Modal>

            {/* Ticket Detail Modal - Professional Bottom Sheet */}
            <Modal
                visible={showTicketModal}
                transparent={true}
                statusBarTranslucent={true}
                animationType="slide"
                onRequestClose={() => setShowTicketModal(false)}
            >
                <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' }}>
                    <View style={{
                        backgroundColor: colors.card,
                        borderTopLeftRadius: 28,
                        borderTopRightRadius: 28,
                        maxHeight: '92%',
                        overflow: 'hidden',
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: -4 },
                        shadowOpacity: 0.25,
                        shadowRadius: 20,
                        elevation: 10,
                    }}>
                        {viewTicket && (
                            <>
                                {/* Colored Header */}
                                <View style={{
                                    backgroundColor: getStatusColor(viewTicket.status, colors),
                                    padding: 24,
                                    paddingBottom: 20,
                                }}>
                                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                                        {/* Status Pill */}
                                        <View style={{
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
                                        }}>
                                            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: getStatusColor(viewTicket.status, colors) }} />
                                            <Text style={{ fontSize: 12, fontWeight: '800', color: getStatusColor(viewTicket.status, colors), textTransform: 'uppercase', letterSpacing: 0.5 }}>{viewTicket.status}</Text>
                                        </View>

                                        {/* Close Button */}
                                        <TouchableOpacity
                                            onPress={() => setShowTicketModal(false)}
                                            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' }}
                                            activeOpacity={0.7}
                                            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                        >
                                            <Ionicons name="close" size={22} color="#fff" />
                                        </TouchableOpacity>
                                    </View>

                                    {/* Title */}
                                    <Text style={{ fontSize: 22, fontWeight: '800', color: '#fff', lineHeight: 28, marginBottom: 14 }} numberOfLines={2}>{viewTicket.title}</Text>

                                    {/* Meta Info */}
                                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <MaterialCommunityIcons name="alert-decagram" size={14} color="rgba(255,255,255,0.9)" />
                                            <Text style={{ fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{getSeverityLabel(viewTicket.severity)}</Text>
                                        </View>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                            <Ionicons name="calendar-outline" size={14} color="rgba(255,255,255,0.9)" />
                                            <Text style={{ fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.85)', textTransform: 'uppercase', letterSpacing: 0.5 }}>{viewTicket.created_at ? new Date(viewTicket.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'N/A'}</Text>
                                        </View>
                                    </View>
                                </View>

                                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 24, paddingTop: 20 }} style={{ maxHeight: 350 }}>

                                    {/* People Info Cards */}
                                    <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20 }}>
                                        <View style={{
                                            flex: 1,
                                            backgroundColor: colors.background,
                                            padding: 16,
                                            borderRadius: 16,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            alignItems: 'center',
                                            gap: 8
                                        }}>
                                            <View style={{
                                                width: 44,
                                                height: 44,
                                                borderRadius: 22,
                                                backgroundColor: colors.primary + '15',
                                                justifyContent: 'center',
                                                alignItems: 'center'
                                            }}>
                                                <Ionicons name="person-circle" size={24} color={colors.primary} />
                                            </View>
                                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>Issued By</Text>
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, textAlign: 'center' }} numberOfLines={1}>{viewTicket.issuer_name}</Text>
                                        </View>

                                        <View style={{
                                            flex: 1,
                                            backgroundColor: colors.background,
                                            padding: 16,
                                            borderRadius: 16,
                                            borderWidth: 1,
                                            borderColor: colors.border,
                                            alignItems: 'center',
                                            gap: 8
                                        }}>
                                            <View style={{
                                                width: 44,
                                                height: 44,
                                                borderRadius: 22,
                                                backgroundColor: getStatusColor(viewTicket.status, colors) + '15',
                                                justifyContent: 'center',
                                                alignItems: 'center'
                                            }}>
                                                <Ionicons name="person" size={24} color={getStatusColor(viewTicket.status, colors)} />
                                            </View>
                                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 }}>Assigned To</Text>
                                            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text, textAlign: 'center' }} numberOfLines={1}>{viewTicket.target_name}</Text>
                                        </View>
                                    </View>

                                    {/* Description Card */}
                                    <View style={{
                                        backgroundColor: colors.background,
                                        padding: 18,
                                        borderRadius: 16,
                                        borderWidth: 1,
                                        borderColor: colors.border,
                                        marginBottom: 16
                                    }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                                            <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                                            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>Description</Text>
                                        </View>
                                        <Text style={{ color: colors.text, fontSize: 15, lineHeight: 24 }}>{viewTicket.description}</Text>
                                    </View>

                                    {/* Contest Note */}
                                    {viewTicket.contest_note && (
                                        <View style={{
                                            backgroundColor: actualTheme === 'dark' ? 'rgba(234, 88, 12, 0.15)' : '#fff7ed',
                                            padding: 16,
                                            borderRadius: 16,
                                            borderWidth: 1,
                                            borderColor: actualTheme === 'dark' ? 'rgba(234, 88, 12, 0.3)' : '#fed7aa',
                                        }}>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                                                <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: '#ea580c15', justifyContent: 'center', alignItems: 'center' }}>
                                                    <Ionicons name="alert-circle" size={18} color="#ea580c" />
                                                </View>
                                                <Text style={{ color: '#ea580c', fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 }}>Contested Reason</Text>
                                            </View>
                                            <Text style={{ color: actualTheme === 'dark' ? '#fdba74' : '#9a3412', fontSize: 14, lineHeight: 22, marginLeft: 42 }}>{viewTicket.contest_note}</Text>
                                        </View>
                                    )}

                                </ScrollView>

                                {/* Footer Actions */}
                                <View style={{
                                    padding: 20,
                                    paddingBottom: 28,
                                    borderTopWidth: 1,
                                    borderTopColor: colors.border,
                                    backgroundColor: colors.card,
                                }}>

                                    {/* Standard User Actions */}
                                    {viewTicket.status === 'OPEN' && (!isManagement || viewTicket.target_user_id === myUserId) && (
                                        <View style={{ flexDirection: 'row', gap: 12 }}>
                                            <TouchableOpacity
                                                style={{
                                                    flex: 1,
                                                    backgroundColor: '#10b981',
                                                    paddingVertical: 16,
                                                    borderRadius: 14,
                                                    alignItems: 'center',
                                                    flexDirection: 'row',
                                                    justifyContent: 'center',
                                                    gap: 10,
                                                    shadowColor: '#10b981',
                                                    shadowOffset: { width: 0, height: 4 },
                                                    shadowOpacity: 0.3,
                                                    shadowRadius: 8,
                                                    elevation: 4,
                                                }}
                                                onPress={() => {
                                                    setShowTicketModal(false);
                                                    setResponseTicket(viewTicket);
                                                    setShowResponseModal(true);
                                                }}
                                                activeOpacity={0.8}
                                            >
                                                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>Acknowledge</Text>
                                            </TouchableOpacity>

                                            <TouchableOpacity
                                                style={{
                                                    flex: 1,
                                                    backgroundColor: colors.background,
                                                    borderWidth: 2,
                                                    borderColor: '#ef4444',
                                                    paddingVertical: 14,
                                                    borderRadius: 14,
                                                    alignItems: 'center',
                                                    flexDirection: 'row',
                                                    justifyContent: 'center',
                                                    gap: 10
                                                }}
                                                onPress={() => {
                                                    setShowTicketModal(false);
                                                    setResponseTicket(viewTicket);
                                                    setShowResponseModal(true);
                                                }}
                                                activeOpacity={0.8}
                                            >
                                                <Ionicons name="alert-circle" size={18} color="#ef4444" />
                                                <Text style={{ color: '#ef4444', fontWeight: '700', fontSize: 14 }}>Contest</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}

                                    {/* Admin Actions */}
                                    {isSuperAdmin && (viewTicket.status === 'CONTESTED') && (
                                        <View style={{ gap: 12 }}>
                                            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSecondary, textAlign: 'center', textTransform: 'uppercase', marginBottom: 4 }}>Admin Resolution Required</Text>
                                            <View style={{ flexDirection: 'row', gap: 12 }}>
                                                <TouchableOpacity
                                                    style={{ flex: 1, backgroundColor: '#10b981', paddingVertical: 14, borderRadius: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, opacity: responding ? 0.6 : 1 }}
                                                    disabled={responding}
                                                    onPress={() => {
                                                        console.log('[Admin] Uphold button pressed');
                                                        triggerAlert(
                                                            "Uphold Ticket",
                                                            "Are you sure you want to uphold this ticket? The staff member's contest will be rejected.",
                                                            "confirm",
                                                            [
                                                                { text: "Cancel", style: "cancel" },
                                                                {
                                                                    text: "Uphold",
                                                                    onPress: () => {
                                                                        console.log('[Admin] Uphold confirmed');
                                                                        handleRespondToTicket('RESOLVE', viewTicket);
                                                                    }
                                                                }
                                                            ]
                                                        );
                                                    }}
                                                    activeOpacity={0.7}
                                                >
                                                    {responding ? (
                                                        <ActivityIndicator size="small" color="#fff" />
                                                    ) : (
                                                        <>
                                                            <MaterialCommunityIcons name="gavel" size={18} color="#fff" />
                                                            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Uphold</Text>
                                                        </>
                                                    )}
                                                </TouchableOpacity>

                                                <TouchableOpacity
                                                    style={{ flex: 1, backgroundColor: '#6b7280', paddingVertical: 14, borderRadius: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8, opacity: responding ? 0.6 : 1 }}
                                                    disabled={responding}
                                                    onPress={() => {
                                                        console.log('[Admin] Void button pressed');
                                                        triggerAlert(
                                                            "Void Ticket",
                                                            "Are you sure you want to void this ticket? The ticket will be dismissed.",
                                                            "confirm",
                                                            [
                                                                { text: "Cancel", style: "cancel" },
                                                                {
                                                                    text: "Void",
                                                                    style: "destructive",
                                                                    onPress: () => {
                                                                        console.log('[Admin] Void confirmed');
                                                                        handleRespondToTicket('VOID', viewTicket);
                                                                    }
                                                                }
                                                            ]
                                                        );
                                                    }}
                                                    activeOpacity={0.7}
                                                >
                                                    {responding ? (
                                                        <ActivityIndicator size="small" color="#fff" />
                                                    ) : (
                                                        <>
                                                            <MaterialCommunityIcons name="cancel" size={18} color="#fff" />
                                                            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>Void</Text>
                                                        </>
                                                    )}
                                                </TouchableOpacity>
                                            </View>
                                        </View>
                                    )}

                                    {/* Admin Dismiss */}
                                    {isSuperAdmin && viewTicket.status === 'OPEN' && (
                                        <TouchableOpacity
                                            onPress={() => {
                                                console.log('[Admin] Dismiss button pressed');
                                                triggerAlert(
                                                    "Dismiss Ticket",
                                                    "Are you sure you want to dismiss this ticket?",
                                                    "confirm",
                                                    [
                                                        { text: "Cancel", style: "cancel" },
                                                        {
                                                            text: "Dismiss",
                                                            style: "destructive",
                                                            onPress: () => {
                                                                console.log('[Admin] Dismiss confirmed');
                                                                handleRespondToTicket('VOID', viewTicket);
                                                            }
                                                        }
                                                    ]
                                                );
                                            }}
                                            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 12, opacity: responding ? 0.6 : 1 }}
                                            disabled={responding}
                                            activeOpacity={0.7}
                                        >
                                            {responding ? (
                                                <ActivityIndicator size="small" color={colors.textSecondary} />
                                            ) : (
                                                <>
                                                    <Ionicons name="trash-outline" size={16} color={colors.textSecondary} />
                                                    <Text style={{ fontWeight: '600', color: colors.textSecondary, marginLeft: 8 }}>Dismiss Ticket</Text>
                                                </>
                                            )}
                                        </TouchableOpacity>
                                    )}

                                    {/* View Only / Resolved Footer */}
                                    {(viewTicket.status === 'RESOLVED' || viewTicket.status === 'VOIDED') && (
                                        <View style={{ alignItems: 'center' }}>
                                            <Text style={{ color: colors.textSecondary, fontSize: 12, fontStyle: 'italic' }}>
                                                This ticket is closed and cannot be modified.
                                            </Text>
                                        </View>
                                    )}
                                </View>
                            </>
                        )}
                        <AlertPortal />
                    </View>
                </View>
            </Modal>

            {/* Response Modal */}
            <Modal visible={showResponseModal} transparent statusBarTranslucent={true} animationType="slide" onRequestClose={() => setShowResponseModal(false)}>
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Respond to Ticket</Text>
                            <TouchableOpacity onPress={() => {
                                setShowResponseModal(false);
                                setContestNote('');
                            }}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        {responseTicket && (
                            <ScrollView showsVerticalScrollIndicator={false}>
                                <Text style={[styles.label, { color: colors.text, marginBottom: 10 }]}>{responseTicket.title}</Text>
                                <Text style={[styles.detailText, { color: colors.textSecondary, marginBottom: 20 }]}>{responseTicket.description}</Text>

                                <Text style={[styles.label, { color: colors.text, marginBottom: 10 }]}>Contest Note (Optional for Acknowledge)</Text>
                                <TextInput
                                    style={[styles.input, styles.textArea, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                    placeholder="Provide reason if contesting..."
                                    value={contestNote}
                                    onChangeText={setContestNote}
                                    multiline
                                    placeholderTextColor={colors.textSecondary}
                                />

                                <View style={{ gap: 10, marginTop: 20 }}>
                                    <TouchableOpacity
                                        style={[styles.responseButton, { backgroundColor: '#10b981' }]}
                                        onPress={() => handleRespondToTicket('ACKNOWLEDGE')}
                                        disabled={responding}
                                    >
                                        {responding ? <ActivityIndicator color="#fff" /> : (
                                            <>
                                                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                                                <Text style={styles.responseButtonText}>Acknowledge (Accept)</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.responseButton, { backgroundColor: '#ef4444' }]}
                                        onPress={() => handleRespondToTicket('CONTEST')}
                                        disabled={responding}
                                    >
                                        {responding ? <ActivityIndicator color="#fff" /> : (
                                            <>
                                                <Ionicons name="alert-circle" size={20} color="#fff" />
                                                <Text style={styles.responseButtonText}>Contest (Dispute)</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>
                        )}
                        <AlertPortal />
                    </View>
                </View>
            </Modal>
            <AlertPortal />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { padding: 15, paddingBottom: 20, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1 },
    headerBack: { marginRight: 15 },
    headerTitleContainer: { flex: 1 },
    headerTitle: { fontSize: 24, fontWeight: '800' },
    headerSubtitle: { fontSize: 13, marginTop: 2 },
    refreshIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },

    tabBar: { flexDirection: 'row', paddingHorizontal: 20, borderBottomWidth: 1 },
    tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, gap: 8, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabText: { fontSize: 15, fontWeight: '600' },

    scrollBody: { padding: 20 },
    section: { marginBottom: 30 },

    filterRow: { marginBottom: 15 },
    filterChip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 10, borderWidth: 1 },
    filterChipText: { fontSize: 13, fontWeight: '600' },

    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
    sectionTitle: { fontSize: 18, fontWeight: '700' },
    countBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    countText: { fontWeight: 'bold', fontSize: 12 },

    ticketCard: { flexDirection: 'row', borderRadius: 16, marginBottom: 15, borderWidth: 1, overflow: 'hidden' },
    cardAccent: { width: 4 },
    cardMain: { flex: 1, padding: 16 },
    cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    ticketTitle: { fontSize: 16, fontWeight: '700', flex: 1, marginRight: 10 },
    statusTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    statusTagText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    ticketDesc: { fontSize: 13, lineHeight: 20, marginBottom: 12 },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    assignedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    assignedText: { fontSize: 11, fontWeight: '600' },
    ticketDate: { fontSize: 11 },
    cardAction: { padding: 16, justifyContent: 'center' },

    participantsContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15, paddingVertical: 8, borderTopWidth: 1 },
    participant: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
    miniAvatar: { width: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center' },
    miniAvatarText: { fontSize: 8, fontWeight: '800' },
    participantName: { fontSize: 11, fontWeight: '600' },
    participantDivider: { width: 1, height: 12 },

    paginationContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 15, marginTop: 20 },
    paginationButton: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
    paginationText: { fontSize: 14, fontWeight: '600' },

    creationSection: { gap: 20 },
    stepCard: { borderRadius: 20, padding: 20, borderWidth: 1 },
    stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
    stepCircle: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    stepNumber: { fontWeight: '800', fontSize: 14 },
    stepTitle: { fontSize: 17, fontWeight: '700' },

    selectorButton: { flexDirection: 'row', alignItems: 'center', padding: 15, borderRadius: 12, marginBottom: 10, gap: 12, borderWidth: 1 },
    selectorButtonText: { flex: 1, fontSize: 15, fontWeight: '500' },

    searchContainer: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, paddingHorizontal: 12, marginBottom: 15, borderWidth: 1 },
    searchInput: { flex: 1, padding: 12, fontSize: 15 },

    staffGrid: { gap: 10 },
    branchStack: { marginBottom: 10 },
    branchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, borderRadius: 10 },
    branchHeaderText: { fontSize: 13, fontWeight: '700' },
    userList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    userChip: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, paddingRight: 12, borderRadius: 20, borderWidth: 1 },
    userChipIcon: { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    userInitial: { fontSize: 12, fontWeight: 'bold' },
    userChipName: { fontSize: 13, fontWeight: '500' },
    userChipNameActive: { color: '#fff' },

    fillingGrid: { gap: 15, marginTop: 10 },
    roleGroup: { gap: 10 },
    roleLabel: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase' },
    roleHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
    batchFillButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
    batchFillText: { fontSize: 11, fontWeight: '700' },
    fillingCard: { width: width * 0.45, padding: 15, borderRadius: 16, borderWidth: 1, gap: 8 },
    priorityTag: { width: 30, height: 4, borderRadius: 2 },
    fillingCardTitle: { fontSize: 14, fontWeight: '700' },
    fillingCardCat: { fontSize: 11, fontWeight: '600' },

    label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
    input: { padding: 16, borderRadius: 12, fontSize: 16, marginBottom: 15, borderWidth: 1 },
    textArea: { height: 120, textAlignVertical: 'top' },
    priorityRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    pSelect: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, alignItems: 'center' },
    pSelectText: { fontSize: 11, fontWeight: '800' },

    anonymousToggle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, marginBottom: 20, borderWidth: 1 },
    anonymousText: { fontSize: 14, fontWeight: '500' },

    submitButton: { flexDirection: 'row', padding: 18, borderRadius: 15, alignItems: 'center', justifyContent: 'center', gap: 10 },
    submitButtonDisabled: { opacity: 0.5 },
    submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

    responseButton: { flexDirection: 'row', padding: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 10 },
    responseButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },

    emptyContainer: { alignItems: 'center', padding: 50, opacity: 0.5 },
    emptyText: { marginTop: 15, fontSize: 16, fontWeight: '500' },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 25 },
    modalContent: { borderRadius: 25, padding: 20 },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
    modalTitle: { fontSize: 20, fontWeight: '800' },
    modalOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1 },
    modalOptionText: { fontSize: 16, fontWeight: '500' },
});


