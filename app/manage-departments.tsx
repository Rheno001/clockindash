import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getDepartments, createDepartment, deleteDepartment, setAuthToken, setDepartmentHead, getAllUsers, removeDepartmentHead } from '@/services/api'; // re-import to fix cache
import { getToken, saveToken, initAuthFromStore } from '@/services/auth';
import { useAuth } from '@/contexts/AuthContext';
import { Modal, FlatList } from 'react-native';

export default function DepartmentManagementScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const [departments, setDepartments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [newDepartmentName, setNewDepartmentName] = useState('');
    const [showCreateForm, setShowCreateForm] = useState(false);

    // Set Head States
    const [showUserModal, setShowUserModal] = useState(false);
    const [users, setUsers] = useState<any[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<any[]>([]);
    const [userSearch, setUserSearch] = useState('');
    const [selectedDept, setSelectedDept] = useState<any>(null);
    const [settingHead, setSettingHead] = useState(false);
    const [loadingUsers, setLoadingUsers] = useState(false);

    useEffect(() => {
        // Initialize authentication and fetch data
        const initializeAuth = async () => {
            await initAuthFromStore();
            const token = await getToken();

            if (!token) {
                Alert.alert(
                    "Authentication Required",
                    "Please login with an admin account to manage departments.",
                    [{ text: "OK", onPress: () => router.push("/(tabs)/Login") }]
                );
                return;
            }

            // Token exists, fetch departments
            fetchDepartments();
        };
        initializeAuth();
    }, []);

    const fetchDepartments = async () => {
        try {
            setLoading(true);
            const { data } = await getDepartments() as any;
            console.log("Departments data:", data);
            const deptList = Array.isArray(data) ? data : (data.data || []);
            setDepartments(deptList);
        } catch (error: any) {
            console.error("Failed to fetch departments:", error);

            // Handle 401 Unauthorized
            if (error.response?.status === 401) {
                Alert.alert(
                    "Session Expired",
                    "Your session is invalid or expired. Please login again.",
                    [{ text: "Login", onPress: () => router.push("/(tabs)/Login") }]
                );
                return;
            }

            Alert.alert("Error", "Failed to load departments");
        } finally {
            setLoading(false);
        }
    };

    const handleCreateDepartment = async () => {
        if (!newDepartmentName.trim()) {
            Alert.alert("Error", "Please enter a department name");
            return;
        }

        try {
            setCreating(true);

            // Use the current user's token (they should be logged in as admin)
            const userToken = await getToken();
            if (!userToken) {
                Alert.alert("Error", "You must be logged in to create departments");
                return;
            }

            console.log("Creating department with current user's token");

            const { data } = await createDepartment({ name: newDepartmentName.trim() }) as any;
            console.log("Created department:", data);

            Alert.alert("Success", "Department created successfully");
            setNewDepartmentName('');
            setShowCreateForm(false);

            // Refresh the departments list
            fetchDepartments();
        } catch (error: any) {
            console.error("Failed to create department:", error);

            // Check if it's an authorization error
            if (error?.response?.status === 401) {
                Alert.alert(
                    "Unauthorized",
                    "You don't have permission to create departments. Please ensure you're logged in as an admin."
                );
            } else if (error?.response?.status === 403) {
                Alert.alert(
                    "Forbidden",
                    "Your account doesn't have admin privileges to create departments."
                );
            } else {
                const errorMsg = error?.response?.data?.message || "Failed to create department";
                Alert.alert("Error", errorMsg);
            }
        } finally {
            setCreating(false);
        }
    };

    const fetchUsers = async () => {
        try {
            setLoadingUsers(true);
            const { data } = await getAllUsers() as any;
            const userList = Array.isArray(data) ? data : (data.data || []);
            setUsers(userList);
            setFilteredUsers(userList);
        } catch (error) {
            console.error("Failed to fetch users:", error);
            Alert.alert("Error", "Failed to load users list");
        } finally {
            setLoadingUsers(false);
        }
    };

    const handleSearchUser = (text: string) => {
        setUserSearch(text);
        if (!text.trim()) {
            setFilteredUsers(users);
            return;
        }
        const filtered = users.filter(user =>
            user.name?.toLowerCase().includes(text.toLowerCase()) ||
            user.email?.toLowerCase().includes(text.toLowerCase())
        );
        setFilteredUsers(filtered);
    };

    const fetchEligibleUsers = async (deptId: string) => {
        try {
            setLoadingUsers(true);
            const { getDepartmentDetails } = await import("@/services/api");
            const { data: resData } = await getDepartmentDetails(deptId) as any;

            // Extract employees list from the department details
            const deptData = resData.data || resData;
            const userList = deptData.employees?.data || deptData.employees || [];

            console.log(`Found ${userList.length} employees in department details for ${deptId}`);
            setUsers(userList);
            setFilteredUsers(userList);
        } catch (error) {
            console.error("Failed to fetch department members:", error);
            // Fallback to all users if the above fails
            fetchUsers();
        } finally {
            setLoadingUsers(false);
        }
    };

    const openSetHeadModal = (dept: any) => {
        // Only CEO and ME_QC can set head as per instructions
        const allowedRoles = ['CEO', 'ME_QC'];
        if (!userRole || !allowedRoles.includes(userRole)) {
            Alert.alert("Access Denied", "Only CEO and ME_QC can set department heads.");
            return;
        }

        setSelectedDept(dept);
        setUserSearch('');
        setShowUserModal(true);

        // Fetch users who are members of this specific department
        fetchEligibleUsers(dept.id);
    };

    const handleConfirmSetHead = async (userId: string, userName: string) => {
        try {
            setSettingHead(true);

            // The user provided this specific token in the latest prompt for CEO/ME_QC operations
            const PROVIDED_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NDIwNSwiZXhwIjoxNzcwMjM2MjA1fQ.AGC0oMFMtIFT_YEzxWBVvwX47rPga3JOjyo3M8arsLU";

            console.log(`Setting head for ${selectedDept.name} using provided token...`);

            await setDepartmentHead({
                department_id: selectedDept.id,
                user_id: userId
            }, PROVIDED_TOKEN);

            Alert.alert("Success", `${userName} has been set as the head of ${selectedDept.name} department`);
            setShowUserModal(false);
            setUserSearch('');

            // Refresh departments to show the new head
            fetchDepartments();
        } catch (error: any) {
            console.error("Failed to set department head:", error);

            // Robust error message for debugging
            let errorMsg = "Failed to set department head";
            if (error.message === "Network Error") {
                errorMsg = "Network Error: Could not reach the server. Please check your internet connection or backend status.";
            } else if (error?.response?.data?.message) {
                errorMsg = error.response.data.message;
            } else if (error.message) {
                errorMsg = error.message;
            }

            Alert.alert("Error", errorMsg);
        } finally {
            setSettingHead(false);
        }
    };

    const handleRemoveHead = async (dept: any) => {
        if (!dept.head && !dept.head_id) {
            Alert.alert("Error", "This department has no head to remove.");
            return;
        }

        const headId = dept.head?.id || dept.head_id;
        const headName = dept.head?.name || "the current head";

        Alert.alert(
            "Remove Department Head",
            `Are you sure you want to remove ${headName} as the head of ${dept.name}?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setSettingHead(true);

                            // Using the provided reliable token for CEO/ME_QC operations
                            const PROVIDED_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjZlM2UyMDYwLTRkMDQtNGE0ZS04YTBmLTA1MjAxM2RlMDBmMiIsImlhdCI6MTc2NzY0NjY1OCwiZXhwIjoxNzcwMjM4NjU4fQ.NazZ14DpmPq5BI7JoyCERIXJmjfOSbfDSGsV24w1Qv4";

                            await removeDepartmentHead({
                                departmentId: dept.id,
                                userId: headId
                            }, PROVIDED_TOKEN);

                            Alert.alert("Success", `Head removed from ${dept.name}`);
                            fetchDepartments();
                        } catch (error: any) {
                            console.error("Failed to remove head:", error);
                            const msg = error?.response?.data?.message || error.message || "Failed to remove head";
                            Alert.alert("Error", msg);
                        } finally {
                            setSettingHead(false);
                        }
                    }
                }
            ]
        );
    };

    const handleDeleteDepartment = async (departmentId: string, departmentName: string) => {
        // Check if user has permission to delete
        const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
        if (!userRole || !allowedRoles.includes(userRole)) {
            Alert.alert(
                "Access Denied",
                "Only ADMIN, CEO, and ME_QC users can delete departments.",
                [{ text: "OK" }]
            );
            return;
        }

        // Show confirmation dialog
        Alert.alert(
            "Delete Department",
            `Are you sure you want to delete "${departmentName}"? This action cannot be undone.`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setDeletingId(departmentId);

                            await deleteDepartment(departmentId);

                            Alert.alert("Success", `Department "${departmentName}" has been deleted successfully.`);

                            // Refresh the departments list
                            fetchDepartments();
                        } catch (error: any) {
                            console.error("Failed to delete department:", error);

                            // Handle specific error cases
                            if (error?.response?.status === 401) {
                                Alert.alert(
                                    "Unauthorized",
                                    "You don't have permission to delete departments. Please ensure you're logged in as an admin."
                                );
                            } else if (error?.response?.status === 403) {
                                Alert.alert(
                                    "Forbidden",
                                    "Your account doesn't have admin privileges to delete departments."
                                );
                            } else if (error?.response?.status === 404) {
                                Alert.alert(
                                    "Not Found",
                                    "This department no longer exists."
                                );
                            } else {
                                const errorMsg = error?.response?.data?.message || "Failed to delete department";
                                Alert.alert("Error", errorMsg);
                            }
                        } finally {
                            setDeletingId(null);
                        }
                    }
                }
            ]
        );
    };

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                    <Text style={styles.headerTitle}>Department Management</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.addButton}
                    onPress={() => setShowCreateForm(!showCreateForm)}
                >
                    <Ionicons name={showCreateForm ? "close" : "add"} size={24} color="#fff" />
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Create Department Form */}
                {showCreateForm && (
                    <View style={styles.createCard}>
                        <Text style={styles.createTitle}>Create New Department</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Department Name (e.g., Tech Team)"
                            value={newDepartmentName}
                            onChangeText={setNewDepartmentName}
                        />
                        <TouchableOpacity
                            style={[styles.createButton, creating && styles.createButtonDisabled]}
                            onPress={handleCreateDepartment}
                            disabled={creating}
                        >
                            {creating ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={styles.createButtonText}>Create Department</Text>
                            )}
                        </TouchableOpacity>
                    </View>
                )}

                {/* Departments List */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Existing Departments ({departments.length})</Text>

                    {loading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color="#008751" />
                            <Text style={styles.loadingText}>Loading departments...</Text>
                        </View>
                    ) : departments.length > 0 ? (
                        departments.map((dept, index) => {
                            const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
                            const canDelete = userRole && allowedRoles.includes(userRole);
                            const isDeleting = deletingId === dept.id;

                            return (
                                <View key={dept.id || index} style={styles.departmentCard}>
                                    <TouchableOpacity
                                        style={styles.departmentCardContent}
                                        onPress={() => router.push(`/department/${dept.id}?name=${encodeURIComponent(dept.name)}`)}
                                        disabled={isDeleting}
                                    >
                                        <View style={styles.departmentIcon}>
                                            <Ionicons name="briefcase" size={24} color="#008751" />
                                        </View>
                                        <View style={styles.departmentInfo}>
                                            <Text style={styles.departmentName}>{dept.name}</Text>
                                            {dept.head ? (
                                                <View style={styles.headInfo}>
                                                    <Ionicons name="person" size={12} color="#008751" />
                                                    <Text style={styles.headText}>Head: {dept.head.name || dept.head.email}</Text>
                                                </View>
                                            ) : (
                                                <Text style={styles.noHeadText}>No head assigned</Text>
                                            )}
                                            <Text style={styles.departmentDate}>
                                                Created: {new Date(dept.created_at).toLocaleDateString()}
                                            </Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={20} color="#ccc" />
                                    </TouchableOpacity>

                                    {/* Head Management - CEO and ME_QC only */}
                                    {(userRole === 'CEO' || userRole === 'ME_QC') && (
                                        <View style={{ flexDirection: 'row' }}>
                                            <TouchableOpacity
                                                style={styles.actionButton}
                                                onPress={() => openSetHeadModal(dept)}
                                            >
                                                <Ionicons name="person-add-outline" size={20} color="#008751" />
                                            </TouchableOpacity>

                                            {(dept.head || dept.head_id) && (
                                                <TouchableOpacity
                                                    style={[styles.actionButton, { backgroundColor: '#fee2e2' }]}
                                                    onPress={() => handleRemoveHead(dept)}
                                                >
                                                    <Ionicons name="person-remove-outline" size={20} color="#dc2626" />
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    )}

                                    {/* Delete Button - Only visible to authorized roles */}
                                    {canDelete && (
                                        <TouchableOpacity
                                            style={styles.deleteButton}
                                            onPress={() => handleDeleteDepartment(dept.id, dept.name)}
                                            disabled={isDeleting}
                                        >
                                            {isDeleting ? (
                                                <ActivityIndicator size="small" color="#dc2626" />
                                            ) : (
                                                <Ionicons name="trash-outline" size={20} color="#dc2626" />
                                            )}
                                        </TouchableOpacity>
                                    )}
                                </View>
                            );
                        })
                    ) : (
                        <View style={styles.emptyState}>
                            <Ionicons name="folder-open-outline" size={64} color="#ccc" />
                            <Text style={styles.emptyStateText}>No departments yet</Text>
                            <Text style={styles.emptyStateSubtext}>Tap the + button to create one</Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* Set Department Head Modal */}
            <Modal
                visible={showUserModal}
                animationType="slide"
                transparent={true}
                onRequestClose={() => setShowUserModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Select Department Head</Text>
                            <TouchableOpacity onPress={() => setShowUserModal(false)}>
                                <Ionicons name="close" size={24} color="#333" />
                            </TouchableOpacity>
                        </View>

                        <View style={styles.searchContainer}>
                            <Ionicons name="search" size={20} color="#666" style={styles.searchIcon} />
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Search employees..."
                                value={userSearch}
                                onChangeText={handleSearchUser}
                            />
                        </View>

                        {loadingUsers ? (
                            <ActivityIndicator size="large" color="#008751" style={styles.modalLoader} />
                        ) : (
                            <FlatList
                                data={filteredUsers}
                                keyExtractor={(item) => item.id}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={styles.userItem}
                                        onPress={() => handleConfirmSetHead(item.id, item.name)}
                                        disabled={settingHead}
                                    >
                                        <View style={styles.userAvatar}>
                                            <Text style={styles.avatarText}>
                                                {item.name ? item.name.charAt(0).toUpperCase() : '?'}
                                            </Text>
                                        </View>
                                        <View style={styles.userInfo}>
                                            <Text style={styles.userName}>{item.name}</Text>
                                            <Text style={styles.userEmail}>{item.email}</Text>
                                        </View>
                                        {settingHead ? (
                                            <ActivityIndicator size="small" color="#008751" />
                                        ) : (
                                            <Ionicons name="add-circle-outline" size={24} color="#008751" />
                                        )}
                                    </TouchableOpacity>
                                )}
                                ListEmptyComponent={
                                    <View style={styles.emptySearch}>
                                        <Ionicons name="people-outline" size={48} color="#ccc" />
                                        <Text style={styles.emptySearchText}>No employees found</Text>
                                    </View>
                                }
                                contentContainerStyle={styles.userList}
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginLeft: 10,
        color: '#333',
    },
    addButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#008751',
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
    },
    scrollContent: {
        padding: 20,
    },
    createCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 20,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    createTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 15,
    },
    input: {
        borderWidth: 1.5,
        borderColor: '#ddd',
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        backgroundColor: '#fafafa',
        marginBottom: 15,
    },
    createButton: {
        backgroundColor: '#008751',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    createButtonDisabled: {
        opacity: 0.6,
    },
    createButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#666',
        marginBottom: 15,
        textTransform: 'uppercase',
    },
    loadingContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
    },
    loadingText: {
        marginTop: 10,
        color: '#666',
        fontSize: 16,
    },
    departmentCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    departmentIcon: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    departmentInfo: {
        flex: 1,
    },
    departmentName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 4,
    },
    departmentDate: {
        fontSize: 12,
        color: '#999',
    },
    departmentCardContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
    },
    deleteButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#fee2e2',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        backgroundColor: '#fff',
        borderRadius: 16,
        borderWidth: 1,
        borderColor: '#eee',
        borderStyle: 'dashed',
    },
    emptyStateText: {
        marginTop: 15,
        fontSize: 18,
        fontWeight: '600',
        color: '#999',
    },
    emptyStateSubtext: {
        marginTop: 5,
        fontSize: 14,
        color: '#ccc',
    },
    headInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
        marginBottom: 4,
    },
    headText: {
        fontSize: 13,
        color: '#008751',
        fontWeight: '600',
        marginLeft: 4,
    },
    noHeadText: {
        fontSize: 12,
        color: '#999',
        fontStyle: 'italic',
        marginTop: 4,
        marginBottom: 4,
    },
    actionButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        height: '80%',
        padding: 20,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f5f5f5',
        borderRadius: 12,
        paddingHorizontal: 15,
        marginBottom: 20,
    },
    searchIcon: {
        marginRight: 10,
    },
    searchInput: {
        flex: 1,
        height: 50,
        fontSize: 16,
    },
    userList: {
        paddingBottom: 20,
    },
    userItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    userAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#008751',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    userAvatarText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
    },
    userEmail: {
        fontSize: 13,
        color: '#666',
    },
    userRoleTag: {
        fontSize: 10,
        color: '#008751',
        backgroundColor: '#e6f4ea',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 4,
        alignSelf: 'flex-start',
        marginTop: 4,
        textTransform: 'uppercase',
        fontWeight: 'bold',
    },
    modalLoader: {
        marginTop: 50,
    },
    emptySearch: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 50,
    },
    emptySearchText: {
        marginTop: 10,
        color: '#999',
        fontSize: 16,
    },
    avatarText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    modalEmptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        marginTop: 20,
    },
    modalEmptyText: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
        marginTop: 15,
        textAlign: 'center',
    },
    modalEmptySubtext: {
        fontSize: 14,
        color: '#666',
        textAlign: 'center',
        marginTop: 10,
        lineHeight: 20,
    },
});
