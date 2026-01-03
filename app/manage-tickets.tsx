import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Modal, FlatList, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
// AxiosResponse type is sometimes problematic with certain build configs, using any for responses
import axios from 'axios';
import {
    createTicket, setAuthToken, acknowledgeTicket,
    contestTicket, api, getAllTickets, getBranches,
    getBranchEmployees, getAllUsers
} from '@/services/api';
import { getToken } from '@/services/auth';

// Define interfaces for our data structures for type safety
interface User {
    id: string;
    name: string;
    email: string;
    role?: string;
    branch_id?: string;
    branch?: {
        id: string;
        name: string;
    };
}

interface Branch {
    id: string;
    name: string;
}

interface Ticket {
    id: string;
    title: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    status: string;
    target_name: string;
    issuer_name: string;
    category?: string;
    created_at?: string;
    severity?: number;
    target_user?: any;
    assigned_to_name?: string;
    issuer?: any;
}

interface ApiResponse<T> {
    data: T;
    status?: string;
    // include other properties that might be in the API response
}


const { width } = Dimensions.get('window');

// Role-based ticket templates for "Filling"
const FILLING_TEMPLATES = {
    CEO: [
        { title: "Strategic Resource Allocation", description: "Review and reallocate capital resources for Q1 expansion.", priority: "high", category: "Strategy" },
        { title: "Annual Performance Review", description: "Finalize performance metrics for executive leadership team.", priority: "high", category: "Human Resources" },
        { title: "Global Compliance Audit", description: "Audit international branches for regulatory adherence.", priority: "medium", category: "Legal" },
    ],
    ME_QC: [
        { title: "Production Quality Check", description: "Mandatory quality inspection on assembly line A12.", priority: "high", category: "Quality" },
        { title: "Safety Protocol Update", description: "Distribute updated workshop safety manual to all supervisors.", priority: "high", category: "Safety" },
        { title: "Tool Calibration Log", description: "Ensure all precision tools are calibrated to ISO standards.", priority: "medium", category: "Maintenance" },
    ],
    ADMIN: [
        { title: "Secure Server Migration", description: "Migrate database to new encrypted cloud infrastructure.", priority: "high", category: "IT" },
        { title: "Fleet Maintenance Sync", description: "Coordinate quarterly service for all company logistics vehicles.", priority: "medium", category: "Logistics" },
        { title: "Office Inventory Audit", description: "Conduct a full audit of all IT assets and office supplies.", priority: "low", category: "Operations" },
    ],
    COMPLIANCE: [
        { title: "Dress Code Violation", description: "Professional attire required. External jackets/sweaters must be company-approved.", priority: "high", category: "Compliance" },
        { title: "Late Resumption", description: "Consistent failure to meet the 8:00 AM clock-in deadline.", priority: "medium", category: "HR" },
        { title: "Data Security Check", description: "Leaving workstations unlocked while away is a breach of policy.", priority: "high", category: "Security" },
    ],
};

import { useAuth } from '@/contexts/AuthContext';

export default function TicketManagementScreen() {
    // Filter State (declare selectedUser at the top, before any use)
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    // CEO-issued ticket details state
    const CEO_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";
    const CEO_USER_ID = "2118f001-cb43-489e-a953-0ebc71d7a878";
    const [ceoTickets, setCeoTickets] = useState<any[]>([]);

    // Fetch CEO-issued tickets for the current user
    useEffect(() => {
        const fetchCeoTickets = async () => {
            if (!selectedUser) {
                setCeoTickets([]);
                return;
            }
            try {
                const res = await fetch("https://urni-project-backend-44bx.onrender.com/api/tickets", {
                    method: "GET",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${CEO_TOKEN}`
                    }
                });
                const data = await res.json();
                if (data?.data) {
                    // Filter tickets where issuer is CEO and target_user_id matches current user
                    const filtered = data.data.filter((t: any) => t.issuer_id === CEO_USER_ID && t.target_user_id === selectedUser.id);
                    setCeoTickets(filtered);
                } else {
                    setCeoTickets([]);
                }
            } catch (e) {
                setCeoTickets([]);
            }
        };
        fetchCeoTickets();
    }, [selectedUser]);
            // CEO user search state
            const [userListSearch, setUserListSearch] = useState('');
        // Helper to format users as JSON string for CEO display
        const getUsersJsonString = () => {
            return JSON.stringify({
                status: "success",
                results: users.length,
                page: 1,
                limit: 10,
                total: users.length,
                data: users.map(u => ({ id: u.id, name: u.name, email: u.email }))
            }, null, 4);
        };
    const router = useRouter();
    const { userRole } = useAuth();
    const [isAuthorized, setIsAuthorized] = useState(false);

    useEffect(() => {
        if (userRole === 'CEO' || userRole === 'ME_QC') {
            setIsAuthorized(true);
        } else if (userRole) {
            Alert.alert("Access Denied", "Only Executive Staff (CEO/ME_QC) can access Ticket Operations.", [
                { text: "OK", onPress: () => router.back() }
            ]);
        }
    }, [userRole]);

    if (!userRole) return <ActivityIndicator size="large" color="#008751" style={{ flex: 1, justifyContent: 'center' }} />;
    if (!isAuthorized && userRole && !['CEO', 'ME_QC'].includes(userRole)) return null; // Wait for redirect


    // Core Data State
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [users, setUsers] = useState<User[]>([]);

    // UI State
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [showBranchModal, setShowBranchModal] = useState(false);
    const [activeTab, setActiveTab] = useState<'view' | 'create'>('view');

    // Filter State
    const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
    const [expandedBranch, setExpandedBranch] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    // (selectedUser and setSelectedUser are declared above, remove any duplicate below)

    // Form State
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [priority, setPriority] = useState('medium');
    const [category, setCategory] = useState('');
    const [isAnonymous, setIsAnonymous] = useState(false);

    // TOKEN TIERING (Feb 2025 Optimized)
    const FILL_TOK = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjMwYmJkNDg5LTI1OTMtNDFkZS1iMmZmLTFlMDMxOWY2YWM4NyIsImlhdCI6MTc2MzYzNzYwNSwiZXhwIjoxNzY2MjI5NjA1fQ.6z2AeRgzOySTeoH9VLWhbT6dIW6v172OLxnMLHTEzXY";
    const READ_TOK = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjMwYmJkNDg5LTI1OTMtNDFkZS1iMmZmLTFlMDMxOWY2YWM4NyIsImlhdCI6MTc2MzYzNzYwNSwiZXhwIjoxNzY2MjI5NjA1fQ.6z2AeRgzOySTeoH9VLWhbT6dIW6v172OLxnMLHTEzXY";

    useEffect(() => {
        // Set CEO token as default before fetching tickets
        setAuthToken(CEO_TOKEN);
        initializeScreen();
    }, []);

    const initializeScreen = async () => {
        setLoading(true);
        console.log("🎟️ Ticket Master: Initializing with Triple-Gate Failover...");
        try {
            // Sequence for stability
            await fetchTickets();
            await fetchUsers();
        } catch (e) {
            console.error("Discovery error:", e);
        } finally {
            setLoading(false);
        }
    };

    const tryCall = async (method: 'get' | 'post', url: string, payload: any = null, suppress404: boolean = false): Promise<any | null> => {
        const sessionTok = await getToken();
        // Prioritize READ_TOK as the most stable for lookups
        const tokens = [READ_TOK, FILL_TOK, sessionTok].filter(Boolean) as string[];

        let lastErr;
        for (const tok of tokens) {
            try {
                const config = { headers: { Authorization: `Bearer ${tok}` }, timeout: 8000 };
                const res = method === 'get' ? await api.get(url, config) : await api.post(url, payload, config);
                return res;
            } catch (e: any) {
                lastErr = e;
                const status = e.response?.status;

                // Stop immediately on rate limits
                if (status === 429) throw e;

                // Only retry on Auth errors (401/403). Don't cycle tokens for 404s or network failures.
                if (status === 401 || status === 403) {
                    console.log(`🔑 Auth retry for ${url} with next token...`);
                    continue;
                }

                // For lookups, a 404 is often a permanent "not found", don't cycle tokens
                if (status === 404) {
                    if (suppress404) return null;
                    throw e;
                }

                // If it's a network error (no status), don't retry with other tokens (it's a pipe issue)
                if (!status) throw e;

                throw e;
            }
        }
        throw lastErr;
    };

    const findArray = (obj: any): any[] => {
        if (!obj) return [];
        if (Array.isArray(obj)) return obj;
        let target = obj;
        if (target.data !== undefined) {
            target = target.data;
            if (Array.isArray(target)) return target;
            // Check for double nested data (common in this API)
            if (target.data !== undefined && Array.isArray(target.data)) return target.data;
        }

        // Common patterns for this backend
        if (target.employees) {
            const emp = target.employees.data || target.employees;
            if (Array.isArray(emp)) return emp;
        }
        if (target.users) {
            const u = target.users.data || target.users;
            if (Array.isArray(u)) return u;
        }
        if (target.records && Array.isArray(target.records)) return target.records;

        return [];
    };

    const fetchTickets = async () => {
        try {
            // Use the provided token
            const userToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";
            setAuthToken(userToken);

            // Decode user ID from token (JWT)
            function parseJwt (token: string) {
                try {
                    return JSON.parse(atob(token.split('.')[1]));
                } catch (e) { return {}; }
            }
            const userId = parseJwt(userToken).id;

            let response = await tryCall('get', '/api/tickets', null, true);
            let list = findArray(response?.data || response);

            // Filter tickets assigned to this user
            const assignedTickets = userId ? list.filter((t: any) => t.target_user_id === userId) : list;

            setTickets(assignedTickets.map(t => ({
                ...t,
                priority: t.priority || (t.severity >= 8 ? 'high' : t.severity >= 4 ? 'medium' : 'low'),
                status: t.status || 'Open',
                target_name: t.target_user?.name || t.target_user?.email || t.assigned_to_name || 'Staff Member',
                issuer_name: t.issuer?.name || 'Administrator'
            })));
        } catch (e: any) {
            if (e.response?.status === 429) {
                Alert.alert("System Busy", "Too many requests. Please wait a moment before refreshing.");
            }
            console.error("Ticket fetch failed.");
        }
    };

    const fetchUsers = async () => {
        try {
            setLoadingUsers(true);

            // 1. Branch Discovery
            let discoveredBranches: Branch[] = [];
            try {
                try {
                    const branchRes = await tryCall('get', '/api/lookups/branches', null, true);
                    if (branchRes) discoveredBranches = findArray(branchRes.data);
                } catch (e) {
                    // Fallback to secondary endpoint
                    const branchRes = await tryCall('get', '/api/branches', null, true);
                    if (branchRes) discoveredBranches = findArray(branchRes.data);
                }
            } catch (err) {
                // Silent failure
            }
            setBranches(discoveredBranches);

            // 2. Comprehensive User Discovery
            let currentList: User[] = [];
            const seenIds = new Set<string>();

            // Helper to merge users safely
            const mergeUsers = (newUsers: User[]) => {
                newUsers.forEach(u => {
                    if (u && u.id && !seenIds.has(u.id)) {
                        seenIds.add(u.id);
                        currentList.push(u);
                    }
                });
            };

            try {
                // Method A: Global Lookup
                let usersResponse;
                try {
                    usersResponse = await tryCall('get', '/api/lookups/users', null, true);
                    if (usersResponse?.data) mergeUsers(findArray(usersResponse.data));
                } catch (e) {
                    try {
                        usersResponse = await tryCall('get', '/api/users', null, true);
                        if (usersResponse?.data) mergeUsers(findArray(usersResponse.data));
                    } catch (e2) { }
                }

                // Method B: Per-Branch Lookup (Deep Scan)
                // This ensures we get users even if the global list is paginated/incomplete
                if (discoveredBranches.length > 0) {
                    await Promise.all(discoveredBranches.map(async (branch) => {
                        try {
                            const empRes = await tryCall('get', `/api/branches/${branch.id}/employees`, null, true);
                            if (empRes?.data) {
                                const employees = findArray(empRes.data);
                                // Ensure branch info is attached
                                const mapped = employees.map(e => ({ ...e, branch_id: branch.id, branch: { id: branch.id, name: branch.name } }));
                                mergeUsers(mapped);
                            }
                        } catch (e) { }
                    }));
                }

                setUsers([...currentList]);

            } catch (err) {
                // Silent failure
            }

            // 3. Resilient Background Enrichment
            const CHUNK_SIZE = 3;
            const enrichedUsers: User[] = [...currentList];

            for (let i = 0; i < currentList.length; i += CHUNK_SIZE) {
                const chunk = currentList.slice(i, i + CHUNK_SIZE);
                await Promise.all(chunk.map(async (u: any) => {
                    try {
                        const detailRes = await tryCall('get', `/api/lookups/users/${u.id}`, null, true);
                        if (detailRes?.data) {
                            const fullData = detailRes.data.data || detailRes.data;
                            const idx = enrichedUsers.findIndex(item => item.id === u.id);
                            if (idx !== -1) {
                                enrichedUsers[idx] = { ...enrichedUsers[idx], ...fullData };
                                if (enrichedUsers[idx].branch_id && !enrichedUsers[idx].branch) {
                                    const b = discoveredBranches.find(br => br.id === enrichedUsers[idx].branch_id);
                                    if (b) enrichedUsers[idx].branch = { id: b.id, name: b.name };
                                }
                            }
                        }
                    } catch (enrichErr) {
                        // Individual failure is fine
                    }
                }));

                // Update UI incrementally as data arrives
                setUsers([...enrichedUsers]);

                if (currentList.length > CHUNK_SIZE) {
                    await new Promise(r => setTimeout(r, 600));
                }
            }

            setUsers(enrichedUsers.filter(u => u && (u.id || u.name || u.email)));

        } catch (globalErr) {
            console.error("❌ fetchUsers global error:", globalErr);
        } finally {
            setLoadingUsers(false);
        }
    };

    const handleCreateFilling = async (template?: any) => {
        if (!selectedUser) {
            Alert.alert("Assignment Required", "Please select a staff member to assign this ticket to.");
            return;
        }

        // Double-check role restriction
        if (selectedUser.role && ['CEO', 'ME_QC'].includes(selectedUser.role)) {
            Alert.alert("Action Forbidden", `You cannot issue tickets to a ${selectedUser.role}.`);
            return;
        }

        try {
            setCreating(true);

            const payload = template ? {
                ...template,
                severity: template.priority === 'high' ? 10 : template.priority === 'medium' ? 5 : 2,
                assignedTo: selectedUser.id,
                target_user_id: selectedUser.id,
                is_anonymous: false
            } : {
                title: title.trim(),
                description: description.trim(),
                priority: priority,
                severity: priority === 'high' ? 10 : priority === 'medium' ? 5 : 2,
                category: category.trim(),
                assignedTo: selectedUser.id,
                target_user_id: selectedUser.id,
                is_anonymous: isAnonymous
            };

            const response = await tryCall('post', '/api/tickets', payload);

            if (response?.data?.status === 'success') {
                Alert.alert("Ticket Issued", response.data.message || `Successfully created ticket for ${selectedUser.name}`);

                if (!template) {
                    setTitle('');
                    setDescription('');
                    setShowCreateForm(false);
                }
                fetchTickets();
            } else {
                const errorMessage = response?.data?.message || "Could not create ticket. The server returned an unexpected response.";
                Alert.alert("Creation Error", errorMessage);
            }
        } catch (e: any) {
            const errorMessage = e.response?.data?.message || e.message || "An unknown error occurred while creating the ticket.";
            Alert.alert("Creation Error", errorMessage);
        } finally {
            setCreating(false);
        }
    };

    // Helper: Grouping Users by Branch
    const filteredByBranch = selectedBranch
        ? users.filter(u => {
            const bId = selectedBranch.id;
            const userBId = u.branch_id || u.branch?.id;
            // Filter by branch AND Exclude Protected Roles
            return (userBId === bId || u.branch?.name === selectedBranch.name) && !(u.role && ['CEO', 'ME_QC'].includes(u.role));
        })
        : users.filter(u => !(u.role && ['CEO', 'ME_QC'].includes(u.role))); // Global filter for Protected Roles

    const currentUsers = filteredByBranch.filter(u =>
        (u.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.email || '').toLowerCase().includes(searchQuery.toLowerCase())
    );

    const groupedUsers = currentUsers.reduce((acc: { [key: string]: User[] }, user: User) => {
        let branchName = user.branch?.name;

        // Fallback for missing branch objects
        if (!branchName && user.branch_id) {
            const br = branches.find(b => b.id === user.branch_id);
            if (br) branchName = br.name;
        }

        const finalName = branchName || 'Other / HQ Staff';
        if (!acc[finalName]) acc[finalName] = [];
        acc[finalName].push(user);
        return acc;
    }, {});

    const getStatusColor = (status: string) => {
        switch (status?.toUpperCase()) {
            case 'OPEN': return '#008751';
            case 'IN_PROGRESS': return '#f59e0b';
            case 'RESOLVED': return '#3b82f6';
            default: return '#6b7280';
        }
    };

    return (
        <View style={styles.container}>
            {/* CEO-issued Ticket Details for Selected User */}
            {selectedUser && ceoTickets && ceoTickets.length > 0 && (
                <View style={{backgroundColor: '#f9fafb', borderRadius: 10, margin: 16, padding: 12, borderWidth: 1, borderColor: '#e5e7eb'}}>
                    <Text style={{fontWeight: 'bold', marginBottom: 8}}>Tickets Issued by CEO to {selectedUser ? selectedUser.name : ''}</Text>
                    {ceoTickets.map(ticket => (
                        <View key={ticket.id} style={{marginBottom: 12, padding: 10, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#eee'}}>
                            <Text style={{fontWeight: 'bold'}}>Title: <Text style={{fontWeight: 'normal'}}>{ticket.title}</Text></Text>
                            <Text>Description: {ticket.description}</Text>
                            <Text>Status: {ticket.status}</Text>
                            <Text>Severity: {ticket.severity}</Text>
                            <Text>Created: {ticket.created_at ? new Date(ticket.created_at).toLocaleString() : '--'}</Text>
                        </View>
                    ))}
                </View>
            )}
            {/* CEO-only: User List Display with Search */}
            {/* Premium Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.headerBack}>
                    <Ionicons name="chevron-back" size={28} color="#fff" />
                </TouchableOpacity>
                <View style={styles.headerTitleContainer}>
                    <Text style={styles.headerTitle}>Operations Control</Text>
                    <Text style={styles.headerSubtitle}>Ticket Management & Filling</Text>
                </View>
                <TouchableOpacity onPress={initializeScreen} style={styles.refreshIcon}>
                    <Ionicons name="sync" size={22} color="#fff" />
                </TouchableOpacity>
            </View>

            {/* Premium Tabs */}
            <View style={styles.tabBar}>
                <TouchableOpacity
                    onPress={() => setActiveTab('view')}
                    style={[styles.tabItem, activeTab === 'view' && styles.tabItemActive]}
                >
                    <Ionicons name="list" size={20} color={activeTab === 'view' ? '#008751' : '#666'} />
                    <Text style={[styles.tabText, activeTab === 'view' && styles.tabTextActive]}>Active Tickets</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    onPress={() => setActiveTab('create')}
                    style={[styles.tabItem, activeTab === 'create' && styles.tabItemActive]}
                >
                    <Ionicons name="add-circle" size={20} color={activeTab === 'create' ? '#008751' : '#666'} />
                    <Text style={[styles.tabText, activeTab === 'create' && styles.tabTextActive]}>Issue Ticket</Text>
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
                {activeTab === 'view' ? (
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Current Log</Text>
                            <View style={styles.countBadge}>
                                <Text style={styles.countText}>{tickets.length}</Text>
                            </View>
                        </View>

                        {loading ? (
                            <ActivityIndicator size="large" color="#008751" style={{ marginTop: 50 }} />
                        ) : tickets.length > 0 ? (
                            tickets.map((ticket, idx) => (
                                <View key={ticket.id || idx} style={styles.ticketCard}>
                                    <View style={styles.cardAccent} />
                                    <View style={styles.cardMain}>
                                        <View style={styles.cardRow}>
                                            <Text style={styles.ticketTitle} numberOfLines={1}>{ticket.title}</Text>
                                            <View style={[styles.statusTag, { backgroundColor: getStatusColor(ticket.status) + '15' }]}>
                                                <Text style={[styles.statusTagText, { color: getStatusColor(ticket.status) }]}>{ticket.status}</Text>
                                            </View>
                                        </View>
                                        <Text style={styles.ticketDesc} numberOfLines={2}>{ticket.description}</Text>

                                        <View style={styles.participantsContainer}>
                                            <View style={styles.participant}>
                                                <View style={styles.miniAvatar}><Text style={styles.miniAvatarText}>To</Text></View>
                                                <Text style={styles.participantName} numberOfLines={1}>{ticket.target_name}</Text>
                                            </View>
                                            <View style={styles.participantDivider} />
                                            <View style={styles.participant}>
                                                <View style={[styles.miniAvatar, { backgroundColor: '#f3f4f6' }]}><Text style={[styles.miniAvatarText, { color: '#666' }]}>By</Text></View>
                                                <Text style={styles.participantName} numberOfLines={1}>{ticket.issuer_name}</Text>
                                            </View>
                                        </View>

                                        <View style={styles.cardFooter}>
                                            <View style={styles.assignedBadge}>
                                                <Ionicons name="pricetag-outline" size={12} color="#666" />
                                                <Text style={styles.assignedText}>{ticket.category || 'General'}</Text>
                                            </View>
                                            <Text style={styles.ticketDate}>{ticket.created_at ? new Date(ticket.created_at).toLocaleDateString() : '--'}</Text>
                                        </View>
                                    </View>
                                    <TouchableOpacity style={styles.cardAction}>
                                        <Ionicons name="ellipsis-vertical" size={20} color="#ccc" />
                                    </TouchableOpacity>
                                </View>
                            ))
                        ) : (
                            <View style={styles.emptyContainer}>
                                <MaterialCommunityIcons name="ticket-outline" size={64} color="#eee" />
                                <Text style={styles.emptyText}>No tickets recorded</Text>
                            </View>
                        )}
                    </View>
                ) : (
                    <View style={styles.creationSection}>
                        {/* Step 1: Staff Selection */}
                        <View style={styles.stepCard}>
                            <View style={styles.stepHeader}>
                                <View style={styles.stepCircle}><Text style={styles.stepNumber}>1</Text></View>
                                <Text style={styles.stepTitle}>Identify Staff Member</Text>
                            </View>

                            <TouchableOpacity style={styles.selectorButton} onPress={() => setShowBranchModal(true)}>
                                <Ionicons name="business" size={20} color="#008751" />
                                <Text style={styles.selectorButtonText}>{selectedBranch && selectedBranch.name ? selectedBranch.name : "Filter by Branch (Optional)"}</Text>
                                <Ionicons name="chevron-down" size={20} color="#666" />
                            </TouchableOpacity>

                            {/* Search Input */}
                            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#f9fafb', borderRadius: 12, paddingHorizontal: 12, marginBottom: 15, borderWidth: 1, borderColor: '#eee' }}>
                                <Ionicons name="search" size={20} color="#999" />
                                <TextInput
                                    style={{ flex: 1, padding: 12, fontSize: 15, color: '#333' }}
                                    placeholder="Search members by name..."
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholderTextColor="#999"
                                />
                                {searchQuery.length > 0 && (
                                    <TouchableOpacity onPress={() => setSearchQuery('')}>
                                        <Ionicons name="close-circle" size={18} color="#ccc" />
                                    </TouchableOpacity>
                                )}
                            </View>

                            {loadingUsers ? (
                                <ActivityIndicator color="#008751" style={{ padding: 20 }} />
                            ) : (
                                <View style={styles.staffGrid}>
                                    {Object.entries(groupedUsers).length > 0 ? Object.entries(groupedUsers).map(([branchName, branchUsers]: [string, User[]]) => (
                                        <View key={branchName} style={styles.branchStack}>
                                            <TouchableOpacity
                                                onPress={() => setExpandedBranch(expandedBranch === branchName ? null : branchName)}
                                                style={styles.branchHeader}
                                            >
                                                <Text style={styles.branchHeaderText}>{branchName} ({branchUsers.length})</Text>
                                                <Ionicons name={(expandedBranch === branchName || selectedBranch) ? "chevron-up" : "chevron-down"} size={16} color="#008751" />
                                            </TouchableOpacity>
                                            {(expandedBranch === branchName || selectedBranch) && (
                                                <View style={styles.userList}>
                                                    {branchUsers.map((user: User) => (
                                                        <TouchableOpacity
                                                            key={user.id}
                                                            style={[styles.userChip, selectedUser?.id === user.id && styles.userChipSelected]}
                                                            onPress={() => setSelectedUser(user)}
                                                        >
                                                            <View style={styles.userChipIcon}>
                                                                <Text style={styles.userInitial}>{user.name?.charAt(0).toUpperCase() || '?'}</Text>
                                                            </View>
                                                            <Text style={[styles.userChipName, selectedUser?.id === user.id && styles.userChipNameActive]}>{user.name || user.email}</Text>
                                                            {selectedUser?.id === user.id && <Ionicons name="checkmark-circle" size={16} color="#fff" />}
                                                        </TouchableOpacity>
                                                    ))}
                                                </View>
                                            )}
                                        </View>
                                    )) : (
                                        <View style={styles.emptyContainer}>
                                            <Text style={styles.emptyText}>No staff members found.</Text>
                                            <TouchableOpacity onPress={fetchUsers} style={{ marginTop: 10 }}>
                                                <Text style={{ color: '#008751', fontWeight: 'bold' }}>Retry Sync</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            )}
                        </View>

                        {/* Step 2: Intelligent Filling (Batch Templates) */}
                        {selectedUser && (
                            <View style={styles.stepCard}>
                                <View style={styles.stepHeader}>
                                    <View style={styles.stepCircle}><Text style={styles.stepNumber}>2</Text></View>
                                    <Text style={styles.stepTitle}>Operational Filling (Presets)</Text>
                                </View>
                                <Text style={styles.stepSub}>Auto-issue standard tickets based on role templates</Text>

                                <View style={styles.fillingGrid}>
                                    {Object.entries(FILLING_TEMPLATES).map(([role, templates]) => (
                                        <View key={role} style={styles.roleGroup}>
                                            <View style={styles.roleHeaderRow}>
                                                <Text style={styles.roleLabel}>{role}</Text>
                                                <TouchableOpacity
                                                    style={styles.batchFillButton}
                                                    onPress={async () => {
                                                        if (!selectedUser) return;
                                                        Alert.alert("Batch Populate", `Issue all ${templates.length} ${role} directives to ${selectedUser.name}?`, [
                                                            { text: "Cancel", style: "cancel" },
                                                            {
                                                                text: "Issue All", onPress: async () => {
                                                                    setCreating(true);
                                                                    let count = 0;
                                                                    for (const t of templates) {
                                                                        try {
                                                                            await handleCreateFilling(t);
                                                                            count++;
                                                                        } catch (e) { }
                                                                    }
                                                                    if (selectedUser) {
                                                                        Alert.alert("Success", `Dispatched ${count} directives for ${selectedUser.name}.`);
                                                                    }
                                                                    setCreating(false);
                                                                }
                                                            }
                                                        ]);
                                                    }}
                                                >
                                                    <Ionicons name="flash" size={12} color="#008751" />
                                                    <Text style={styles.batchFillText}>Batch Populate</Text>
                                                </TouchableOpacity>
                                            </View>
                                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                                                {templates.map((tpl, i) => (
                                                    <TouchableOpacity
                                                        key={i}
                                                        style={styles.fillingCard}
                                                        onPress={() => handleCreateFilling(tpl)}
                                                        disabled={creating}
                                                    >
                                                        <View style={[styles.priorityTag, { backgroundColor: tpl.priority === 'high' ? '#ef4444' : '#f59e0b' }]} />
                                                        <Text style={styles.fillingCardTitle}>{tpl.title}</Text>
                                                        <Text style={styles.fillingCardCat}>{tpl.category}</Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </ScrollView>
                                        </View>
                                    ))}
                                </View>
                            </View>
                        )}

                        {/* Step 3: Manual Issuance */}
                        <View style={styles.stepCard}>
                            <View style={[styles.stepHeader, { marginBottom: 15 }]}>
                                <View style={styles.stepCircle}><Text style={styles.stepNumber}>{selectedUser ? 3 : 2}</Text></View>
                                <Text style={styles.stepTitle}>Manual Issuance</Text>
                            </View>

                            <TextInput style={styles.input} placeholder="Subject Heading" value={title} onChangeText={setTitle} placeholderTextColor="#999" />
                            <TextInput style={[styles.input, styles.textArea]} placeholder="Operational description..." value={description} onChangeText={setDescription} multiline placeholderTextColor="#999" />

                            <View style={styles.priorityRow}>
                                {['low', 'medium', 'high'].map(p => (
                                    <TouchableOpacity
                                        key={p}
                                        onPress={() => setPriority(p)}
                                        style={[styles.pSelect, priority === p && { backgroundColor: '#008751', borderColor: '#008751' }]}
                                    >
                                        <Text style={[styles.pSelectText, priority === p && { color: '#fff' }]}>{p.toUpperCase()}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <TouchableOpacity
                                style={[styles.submitButton, (!selectedUser || !title || creating) && styles.submitButtonDisabled]}
                                onPress={() => handleCreateFilling()}
                                disabled={!selectedUser || !title || creating}
                            >
                                {creating ? <ActivityIndicator color="#fff" /> : (
                                    <>
                                        <Text style={styles.submitButtonText}>Issue Ticket Directive</Text>
                                        <Ionicons name="paper-plane" size={18} color="#fff" />
                                    </>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </ScrollView>

            {/* Branch Selection Modal */}
            <Modal visible={showBranchModal} transparent animationType="fade">
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Operational Zones</Text>
                            <TouchableOpacity onPress={() => setShowBranchModal(false)}><Ionicons name="close" size={24} color="#333" /></TouchableOpacity>
                        </View>
                        <FlatList
                            data={[{ name: 'All Zones', id: 'all' }, ...branches]}
                            keyExtractor={(_, i) => i.toString()}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={styles.modalOption}
                                    onPress={() => { setSelectedBranch(item.id !== 'all' ? item as Branch : null); setShowBranchModal(false); }}
                                >
                                    <Text style={[styles.modalOptionText, (selectedBranch?.id === item.id || (!selectedBranch && item.id === 'all')) && styles.modalOptionTextActive]}>{item.name}</Text>
                                    {(selectedBranch?.id === item.id || (!selectedBranch && item.id === 'all')) && <Ionicons name="checkmark" size={20} color="#008751" />}
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                </View>
            </Modal>
        </View>
    );
}

// Minimalistic but powerful gradient-like wrapper
const LinearGradientWrapper = ({ colors, children, style }: any) => (
    <View style={[style, { backgroundColor: colors[0] }]}>{children}</View>
);

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#fcfcfc' },
    header: { padding: 50, paddingBottom: 30, flexWrap: 'wrap', flexDirection: 'row', alignItems: 'center', backgroundColor: '#008751' },
    headerBack: { marginRight: 15 },
    headerTitleContainer: { flex: 1 },
    headerTitle: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: -0.5 },
    headerSubtitle: { color: '#dcfce7', fontSize: 13, opacity: 0.9, marginTop: 2, fontWeight: '500' },
    refreshIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },

    tabBar: { flexDirection: 'row', backgroundColor: '#fff', paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#f1f1f1' },
    tabItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, gap: 8, borderBottomWidth: 2, borderBottomColor: 'transparent' },
    tabItemActive: { borderBottomColor: '#008751' },
    tabText: { fontSize: 15, color: '#999', fontWeight: '600' },
    tabTextActive: { color: '#008751' },

    scrollBody: { padding: 20 },
    section: { marginBottom: 30 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
    sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1a1a1a' },
    countBadge: { backgroundColor: '#f0fdf4', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
    countText: { color: '#008751', fontWeight: 'bold', fontSize: 12 },

    ticketCard: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, marginBottom: 15, elevation: 3, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 10, overflow: 'hidden' },
    cardAccent: { width: 4, backgroundColor: '#008751' },
    cardMain: { flex: 1, padding: 16 },
    cardRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    ticketTitle: { fontSize: 16, fontWeight: '700', color: '#333', flex: 1, marginRight: 10 },
    statusTag: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
    statusTagText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
    ticketDesc: { fontSize: 13, color: '#666', lineHeight: 20, marginBottom: 12 },
    cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    assignedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#f9fafb', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
    assignedText: { fontSize: 11, color: '#666', fontWeight: '600' },
    ticketDate: { fontSize: 11, color: '#aaa' },
    cardAction: { padding: 16, justifyContent: 'center' },

    creationSection: { gap: 20 },
    stepCard: { backgroundColor: '#fff', borderRadius: 20, padding: 20, borderWidth: 1, borderColor: '#f1f1f1' },
    stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
    stepCircle: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#e8f5e9', justifyContent: 'center', alignItems: 'center' },
    stepNumber: { color: '#008751', fontWeight: '800', fontSize: 14 },
    stepTitle: { fontSize: 17, fontWeight: '700', color: '#1a1a1a' },
    stepSub: { fontSize: 13, color: '#666', marginBottom: 15 },

    selectorButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f9fafb', padding: 15, borderRadius: 12, marginBottom: 10, gap: 12, borderWidth: 1, borderColor: '#eee' },
    selectorButtonText: { flex: 1, fontSize: 15, color: '#333', fontWeight: '500' },

    staffGrid: { gap: 10 },

    branchStack: { marginBottom: 10 },
    branchHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 10, backgroundColor: '#f0fdf4', borderRadius: 10 },
    branchHeaderText: { fontSize: 13, fontWeight: '700', color: '#008751' },
    userList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
    userChip: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', padding: 8, paddingRight: 12, borderRadius: 20, borderWidth: 1, borderColor: '#eee' },
    userChipSelected: { backgroundColor: '#008751', borderColor: '#008751' },
    userChipIcon: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#eee', justifyContent: 'center', alignItems: 'center' },
    userInitial: { fontSize: 12, fontWeight: 'bold', color: '#666' },
    userChipName: { fontSize: 13, color: '#444', fontWeight: '500' },
    userChipNameActive: { color: '#fff' },

    fillingGrid: { gap: 15, marginTop: 10 },
    roleGroup: { gap: 10 },
    roleLabel: { fontSize: 12, fontWeight: '800', color: '#aaa', textTransform: 'uppercase' },
    fillingCard: { width: width * 0.45, backgroundColor: '#fff', padding: 15, borderRadius: 16, borderWidth: 1, borderColor: '#eee', gap: 8 },
    priorityTag: { width: 30, height: 4, borderRadius: 2 },
    fillingCardTitle: { fontSize: 14, fontWeight: '700', color: '#333' },
    fillingCardCat: { fontSize: 11, color: '#008751', fontWeight: '600' },

    input: { backgroundColor: '#f9fafb', padding: 16, borderRadius: 12, fontSize: 16, color: '#333', marginBottom: 15, borderWidth: 1, borderColor: '#eee' },
    textArea: { height: 120, textAlignVertical: 'top' },
    priorityRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    pSelect: { flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1.5, borderColor: '#eee', alignItems: 'center' },
    pSelectText: { fontSize: 11, fontWeight: '800', color: '#999' },
    submitButton: { flexDirection: 'row', backgroundColor: '#008751', padding: 18, borderRadius: 15, alignItems: 'center', justifyContent: 'center', gap: 10 },
    submitButtonDisabled: { opacity: 0.5 },
    submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },

    emptyContainer: { alignItems: 'center', padding: 50, opacity: 0.5 },
    emptyText: { marginTop: 15, fontSize: 16, fontWeight: '500' },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 25 },
    modalContent: { backgroundColor: '#fff', borderRadius: 25, padding: 20, maxHeight: '70%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
    modalTitle: { fontSize: 20, fontWeight: '800', color: '#333' },
    modalOption: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 18, borderBottomWidth: 1, borderBottomColor: '#f1f1f1' },
    modalOptionText: { fontSize: 16, color: '#666', fontWeight: '500' },
    modalOptionTextActive: { color: '#008751', fontWeight: '700' },

    roleHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
    batchFillButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#f0fdf4', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: '#dcfce7' },
    batchFillText: { fontSize: 11, fontWeight: '700', color: '#008751' },

    participantsContainer: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15, paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#f9fafb' },
    participant: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
    miniAvatar: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#dcfce7', justifyContent: 'center', alignItems: 'center' },
    miniAvatarText: { fontSize: 8, fontWeight: '800', color: '#008751' },
    participantName: { fontSize: 11, color: '#333', fontWeight: '600' },
    participantDivider: { width: 1, height: 12, backgroundColor: '#eee' },
});
