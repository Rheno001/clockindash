import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { addDepartmentUser, createDepartment, deleteDepartment, getAllUsers, getDepartments, removeDepartmentHead, removeDepartmentUser, setDepartmentHead } from '@/services/api'; // re-import to fix cache
import { getToken, initAuthFromStore } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Modal, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function DepartmentManagementScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();
    const [departments, setDepartments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [newDepartmentName, setNewDepartmentName] = useState('');
    const [showCreateForm, setShowCreateForm] = useState(false);

    // Set Head States
    const [loadingUsers, setLoadingUsers] = useState(false);
    const [actionType, setActionType] = useState<'SET_HEAD' | 'MANAGE_MEMBERS'>('SET_HEAD');
    const [isRemoving, setIsRemoving] = useState<string | null>(null);

    // Modal & User Selection States
    const [showUserModal, setShowUserModal] = useState(false);
    const [selectedDept, setSelectedDept] = useState<any>(null);
    const [users, setUsers] = useState<any[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<any[]>([]);
    const [userSearch, setUserSearch] = useState('');
    const [settingHead, setSettingHead] = useState(false);

    // Custom Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState<AlertType>("info");
    const [onAlertConfirm, setOnAlertConfirm] = useState<(() => void) | undefined>(undefined);
    const [alertButtons, setAlertButtons] = useState<any[] | undefined>(undefined);

    const showAlert = (title: string, message: string, type: AlertType = "info", onConfirm?: () => void, buttons?: any[]) => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertType(type);
        setOnAlertConfirm(() => onConfirm);
        setAlertButtons(buttons);
        setAlertVisible(true);
    };

    useEffect(() => {
        // Initialize authentication and fetch data
        const initializeAuth = async () => {
            await initAuthFromStore();
            const token = await getToken();

            if (!token) {
                showAlert(
                    "Authentication Required",
                    "Please login with an admin account to manage departments.",
                    "warning",
                    undefined,
                    [{ text: "OK", onPress: () => router.push("/Login") }]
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
                showAlert(
                    "Session Expired",
                    "Your session is invalid or expired. Please login again.",
                    "error",
                    undefined,
                    [{ text: "Login", onPress: () => router.push("/Login") }]
                );
                return;
            }

            showAlert("Error", "Failed to load departments", "error");
        } finally {
            setLoading(false);
        }
    };

    const handleCreateDepartment = async () => {
        if (!newDepartmentName.trim()) {
            showAlert("Error", "Please enter a department name", "warning");
            return;
        }

        try {
            setCreating(true);

            // Use the current user's token (they should be logged in as admin)
            const userToken = await getToken();
            if (!userToken) {
                showAlert("Error", "You must be logged in to create departments", "error");
                return;
            }

            console.log("Creating department with current user's token");

            const { data } = await createDepartment({ name: newDepartmentName.trim() }) as any;
            console.log("Created department:", data);

            showAlert("Success", "Department created successfully", "success");
            setNewDepartmentName('');
            setShowCreateForm(false);

            // Refresh the departments list
            fetchDepartments();
        } catch (error: any) {
            console.error("Failed to create department:", error);

            // Check if it's an authorization error
            if (error?.response?.status === 401) {
                showAlert(
                    "Unauthorized",
                    "You don't have permission to create departments. Please ensure you're logged in as an admin.",
                    "error"
                );
            } else if (error?.response?.status === 403) {
                showAlert(
                    "Forbidden",
                    "Your account doesn't have admin privileges to create departments.",
                    "error"
                );
            } else {
                const errorMsg = error?.response?.data?.message || "Failed to create department";
                showAlert("Error", errorMsg, "error");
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
            showAlert("Error", "Failed to load users list", "error");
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
        // Note: In some cases ADMIN might need it, but sticking to user's "ME_QC" instruction if specific
        if (!userRole || !allowedRoles.includes(userRole)) {
            showAlert("Access Denied", "Only CEO and ME_QC can set department heads.", "error");
            return;
        }

        setSelectedDept(dept);
        setActionType('SET_HEAD');
        setUserSearch('');
        setShowUserModal(true);

        // Fetch users who are members of this specific department
        fetchEligibleUsers(dept.id);
    };

    const openManageMembersModal = (dept: any) => {
        // CEO, ME_QC, ADMIN, and the Department Head themselves can manage users
        // For simplicity, we check if the user is the head later, but here we check roles
        const allowedRoles = ['CEO', 'ME_QC', 'ADMIN', 'DEPARTMENT_HEAD', 'HOD'];
        if (!userRole || !allowedRoles.includes(userRole)) {
            showAlert("Access Denied", "You don't have permission to manage department users.", "error");
            return;
        }

        setSelectedDept(dept);
        setActionType('MANAGE_MEMBERS');
        setUserSearch('');
        setShowUserModal(true);

        // For managing members, we want to show ALL users (to add new ones) 
        // OR we can show existing ones with a "Remove" button
        fetchUsers();
    };

    const handleConfirmSetHead = async (userId: string, userName: string) => {
        try {
            setSettingHead(true);
            const sessionToken = await getToken();

            console.log(`Setting head for ${selectedDept.name} using active session...`);

            await setDepartmentHead({
                department_id: selectedDept.id,
                user_id: userId
            }, sessionToken || undefined);

            showAlert("Success", `${userName} has been set as the head of ${selectedDept.name} department`, "success");
            setShowUserModal(false);
            setUserSearch('');
            fetchDepartments();
        } catch (error: any) {
            console.error("Failed to set department head:", error);
            const msg = error?.response?.data?.message || error.message || "Failed to set department head";
            showAlert("Error", msg, "error");
        } finally {
            setSettingHead(false);
        }
    };

    const handleConfirmAddMember = async (userId: string, userName: string) => {
        try {
            setSettingHead(true);
            const sessionToken = await getToken();

            await addDepartmentUser({
                departmentId: selectedDept.id,
                userId: userId
            }, sessionToken || undefined);

            showAlert("Success", `${userName} added to ${selectedDept.name}`, "success");
            // Don't close modal, just refresh lists
            fetchDepartments();
        } catch (error: any) {
            console.error("Failed to add user:", error);
            const msg = error?.response?.data?.message || error.message || "Failed to add user";
            showAlert("Error", msg, "error");
        } finally {
            setSettingHead(false);
        }
    };

    const handleRemoveMember = async (userId: string, userName: string) => {
        try {
            setIsRemoving(userId);
            const sessionToken = await getToken();

            await removeDepartmentUser({
                departmentId: selectedDept.id,
                userId: userId
            }, sessionToken || undefined);

            showAlert("Success", `${userName} removed from ${selectedDept.name}`, "success");
            fetchDepartments();
        } catch (error: any) {
            console.error("Failed to remove user:", error);
            const msg = error?.response?.data?.message || error.message || "Failed to remove user";
            showAlert("Error", msg, "error");
        } finally {
            setIsRemoving(null);
        }
    };

    const handleRemoveHead = async (dept: any) => {
        if (!dept.head && !dept.head_id) {
            showAlert("Error", "This department has no head to remove.", "error");
            return;
        }

        const headId = dept.head?.id || dept.head_id;
        const headName = dept.head?.name || "the current head";

        showAlert(
            "Remove Department Head",
            `Are you sure you want to remove ${headName} as the head of ${dept.name}?`,
            "confirm",
            undefined,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Remove",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setSettingHead(true);

                            // Fetch current session token instead of using expired hardcoded token
                            const sessionToken = await getToken();

                            await removeDepartmentHead({
                                departmentId: dept.id,
                                userId: headId
                            }, sessionToken || undefined);

                            showAlert("Success", `Head removed from ${dept.name}`, "success");
                            fetchDepartments();
                        } catch (error: any) {
                            console.error("Failed to remove head:", error);
                            const msg = error?.response?.data?.message || error.message || "Failed to remove head";
                            showAlert("Error", msg, "error");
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
            showAlert(
                "Access Denied",
                "Only ADMIN, CEO, and ME_QC users can delete departments.",
                "error"
            );
            return;
        }

        // Show confirmation dialog
        showAlert(
            "Delete Department",
            `Are you sure you want to delete "${departmentName}"? This action cannot be undone.`,
            "confirm",
            undefined,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setDeletingId(departmentId);

                            await deleteDepartment(departmentId);

                            showAlert("Success", `Department "${departmentName}" has been deleted successfully.`, "success");

                            // Refresh the departments list
                            fetchDepartments();
                        } catch (error: any) {
                            console.error("Failed to delete department:", error);

                            // Handle specific error cases
                            if (error?.response?.status === 401) {
                                showAlert(
                                    "Unauthorized",
                                    "You don't have permission to delete departments. Please ensure you're logged in as an admin.",
                                    "error"
                                );
                            } else if (error?.response?.status === 403) {
                                showAlert(
                                    "Forbidden",
                                    "Your account doesn't have admin privileges to delete departments.",
                                    "error"
                                );
                            } else if (error?.response?.status === 404) {
                                showAlert(
                                    "Not Found",
                                    "This department no longer exists.",
                                    "error"
                                );
                            } else {
                                const errorMsg = error?.response?.data?.message || "Failed to delete department";
                                showAlert("Error", errorMsg, "error");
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
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <View style={styles.headerTop}>
                    <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                        <View style={[styles.backIconContainer, { backgroundColor: colors.border + '40' }]}>
                            <Ionicons name="arrow-back" size={20} color={colors.text} />
                        </View>
                    </TouchableOpacity>
                    <View style={styles.headerTitleContainer}>
                        <Text style={[styles.headerTitle, { color: colors.text }]}>Departments</Text>
                        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Manage your organizational units</Text>
                    </View>
                    {userRole !== 'CEO' && (
                        <TouchableOpacity
                            style={[styles.addButton, { backgroundColor: showCreateForm ? colors.error + '20' : colors.primary }]}
                            onPress={() => setShowCreateForm(!showCreateForm)}
                            activeOpacity={0.8}
                        >
                            <Ionicons name={showCreateForm ? "close" : "add"} size={24} color={showCreateForm ? colors.error : "#fff"} />
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Create Department Form */}
                {showCreateForm && (
                    <View style={[styles.createCard, { backgroundColor: colors.card, shadowColor: colors.primary }]}>
                        <View style={styles.createCardHeader}>
                            <View style={[styles.createIconBg, { backgroundColor: colors.primary + '15' }]}>
                                <Ionicons name="add-circle" size={24} color={colors.primary} />
                            </View>
                            <Text style={[styles.createTitle, { color: colors.text }]}>New Department</Text>
                        </View>

                        <View style={styles.inputWrapper}>
                            <Text style={[styles.inputLabel, { color: colors.primary }]}>DEPARTMENT NAME</Text>
                            <TextInput
                                style={[styles.input, {
                                    borderColor: colors.border,
                                    color: colors.text,
                                    backgroundColor: actualTheme === 'dark' ? 'rgba(255,255,255,0.03)' : '#fcfcfc'
                                }]}
                                placeholder="e.g. Engineering, Sales, HR"
                                placeholderTextColor={colors.textSecondary + '80'}
                                value={newDepartmentName}
                                onChangeText={setNewDepartmentName}
                                autoFocus
                            />
                        </View>

                        <TouchableOpacity
                            style={[styles.createButton, { backgroundColor: colors.primary }, creating && styles.createButtonDisabled]}
                            onPress={handleCreateDepartment}
                            disabled={creating}
                            activeOpacity={0.9}
                        >
                            {creating ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <View style={styles.createButtonInner}>
                                    <Text style={styles.createButtonText}>Create Department</Text>
                                    <Ionicons name="chevron-forward" size={18} color="#fff" style={{ marginLeft: 8 }} />
                                </View>
                            )}
                        </TouchableOpacity>
                    </View>
                )}

                {/* Departments List */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>ACTIVE DEPARTMENTS</Text>
                        <View style={[styles.badge, { backgroundColor: colors.primary + '15' }]}>
                            <Text style={[styles.badgeText, { color: colors.primary }]}>{departments.length}</Text>
                        </View>
                    </View>

                    {loading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color={colors.primary} />
                            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Synchronizing data...</Text>
                        </View>
                    ) : departments.length > 0 ? (
                        departments.map((dept, index) => {
                            const allowedRoles = ['ME_QC', 'ADMIN'];
                            const canDelete = userRole && allowedRoles.includes(userRole);
                            const isDeleting = deletingId === dept.id;
                            const hasHead = !!(dept.head || dept.head_id);

                            return (
                                <View key={dept.id || index} style={[styles.deptCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                                    <View style={styles.deptCardContent}>
                                        <TouchableOpacity
                                            style={styles.deptMainArea}
                                            onPress={() => router.push(`/department/${dept.id}?name=${encodeURIComponent(dept.name)}`)}
                                            disabled={isDeleting}
                                            activeOpacity={0.7}
                                        >
                                            <View style={[styles.deptIconBox, { backgroundColor: colors.primary + '10' }]}>
                                                <Ionicons name="briefcase" size={22} color={colors.primary} />
                                            </View>
                                            <View style={styles.deptTextInfo}>
                                                <Text style={[styles.deptNameText, { color: colors.text }]} numberOfLines={1}>{dept.name}</Text>
                                                <View style={styles.deptMetaTags}>
                                                    <View style={[styles.metaTag, { backgroundColor: colors.border + '30' }]}>
                                                        <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
                                                        <Text style={[styles.metaTagText, { color: colors.textSecondary }]}>
                                                            {new Date(dept.created_at).toLocaleDateString()}
                                                        </Text>
                                                    </View>
                                                </View>
                                            </View>
                                            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                                        </TouchableOpacity>

                                        <View style={[styles.divider, { backgroundColor: colors.border }]} />

                                        <View style={styles.deptFooterArea}>
                                            <View style={styles.headDisplay}>
                                                <Text style={[styles.displayLabel, { color: colors.textSecondary }]}>MANAGED BY</Text>
                                                {dept.head ? (
                                                    <View style={styles.headTag}>
                                                        <View style={[styles.headAvatarSmall, { backgroundColor: colors.primary }]}>
                                                            <Text style={styles.headAvatarChar}>
                                                                {(dept.head.name || 'H').charAt(0).toUpperCase()}
                                                            </Text>
                                                        </View>
                                                        <Text style={[styles.headNameText, { color: colors.text }]} numberOfLines={1}>
                                                            {dept.head.name}
                                                        </Text>
                                                    </View>
                                                ) : (
                                                    <Text style={[styles.unassignedText, { color: colors.textSecondary }]}>No head assigned</Text>
                                                )}
                                            </View>

                                            <View style={styles.mgmtActions}>
                                                {(userRole === 'CEO' || userRole === 'ME_QC' || userRole === 'ADMIN' || userRole === 'DEPARTMENT_HEAD' || userRole === 'HOD') && (
                                                    <TouchableOpacity
                                                        style={[styles.actionIconButton, { backgroundColor: colors.primary + '10' }]}
                                                        onPress={() => openManageMembersModal(dept)}
                                                        title="Manage Members"
                                                    >
                                                        <Ionicons name="people" size={16} color={colors.primary} />
                                                    </TouchableOpacity>
                                                )}

                                                {(userRole === 'CEO' || userRole === 'ME_QC') && (
                                                    <View style={styles.mgmtActions}>
                                                        <TouchableOpacity
                                                            style={[styles.actionIconButton, { backgroundColor: colors.primary + '10' }]}
                                                            onPress={() => openSetHeadModal(dept)}
                                                            title="Set Head"
                                                        >
                                                            <Ionicons name={hasHead ? "sync" : "person-add"} size={16} color={colors.primary} />
                                                        </TouchableOpacity>

                                                        {hasHead && (
                                                            <TouchableOpacity
                                                                style={[styles.actionIconButton, { backgroundColor: colors.error + '10' }]}
                                                                onPress={() => handleRemoveHead(dept)}
                                                                title="Remove Head"
                                                            >
                                                                <Ionicons name="person-remove" size={16} color={colors.error} />
                                                            </TouchableOpacity>
                                                        )}
                                                    </View>
                                                )}

                                                {canDelete && (
                                                    <TouchableOpacity
                                                        style={[styles.actionIconButton, { backgroundColor: colors.error + '10' }]}
                                                        onPress={() => handleDeleteDepartment(dept.id, dept.name)}
                                                        disabled={isDeleting}
                                                    >
                                                        {isDeleting ? (
                                                            <ActivityIndicator size="small" color={colors.error} />
                                                        ) : (
                                                            <Ionicons name="trash" size={16} color={colors.error} />
                                                        )}
                                                    </TouchableOpacity>
                                                )}
                                            </View>
                                        </View>
                                    </View>
                                </View>
                            );
                        })
                    ) : (
                        <View style={[styles.emptyContainer, { backgroundColor: colors.card }]}>
                            <View style={[styles.emptyIconCircle, { backgroundColor: colors.border + '30' }]}>
                                <Ionicons name="folder-open" size={48} color={colors.textSecondary} />
                            </View>
                            <Text style={[styles.emptyTitleText, { color: colors.text }]}>No Departments Yet</Text>
                            <Text style={[styles.emptySubtitleText, { color: colors.textSecondary }]}>Start organizing your team by creating a department.</Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* Selection Modal */}
            <Modal
                visible={showUserModal}
                animationType="slide"
                transparent={true}
                statusBarTranslucent
                onRequestClose={() => setShowUserModal(false)}
            >
                <View style={styles.modalBackdrop}>
                    <View style={[styles.premiumModal, { backgroundColor: colors.card }]}>
                        <View style={styles.modalBar} />
                        <View style={styles.modalHeaderRow}>
                            <View>
                                <Text style={[styles.modalTitleText, { color: colors.text }]}>Select Department Head</Text>
                                <Text style={[styles.modalSubtitleText, { color: colors.textSecondary }]}>Choose an employee to lead {selectedDept?.name}</Text>
                            </View>
                            <TouchableOpacity onPress={() => setShowUserModal(false)} style={styles.closeBtn}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <View style={[styles.premiumSearch, { backgroundColor: actualTheme === 'dark' ? colors.primary + '10' : '#f8f9fa' }]}>
                            <Ionicons name="search" size={20} color={colors.textSecondary} style={{ marginRight: 10 }} />
                            <TextInput
                                style={[styles.premiumSearchInput, { color: colors.text }]}
                                placeholder="Search employees..."
                                placeholderTextColor={colors.textSecondary + '80'}
                                value={userSearch}
                                onChangeText={handleSearchUser}
                            />
                        </View>

                        {loadingUsers ? (
                            <View style={styles.modalLoading}>
                                <ActivityIndicator size="large" color={colors.primary} />
                            </View>
                        ) : (
                            <FlatList
                                data={filteredUsers}
                                keyExtractor={(item) => item.id}
                                showsVerticalScrollIndicator={false}
                                renderItem={({ item }) => (
                                    <TouchableOpacity
                                        style={[styles.premiumUserItem, { borderBottomColor: colors.border + '50' }]}
                                        onPress={() => actionType === 'SET_HEAD' ? handleConfirmSetHead(item.id, item.name) : handleConfirmAddMember(item.id, item.name)}
                                        disabled={settingHead || isRemoving === item.id}
                                    >
                                        <View style={[styles.userAvatarBox, { backgroundColor: colors.primary }]}>
                                            <Text style={styles.userAvatarChar}>
                                                {item.name ? item.name.charAt(0).toUpperCase() : '?'}
                                            </Text>
                                        </View>
                                        <View style={styles.userMainInfo}>
                                            <Text style={[styles.userNameText, { color: colors.text }]}>{item.name}</Text>
                                            <Text style={[styles.userEmailText, { color: colors.textSecondary }]}>
                                                {item.email} {item.department_id === selectedDept?.id ? '(Member)' : ''}
                                            </Text>
                                        </View>

                                        {settingHead && actionType !== 'MANAGE_MEMBERS' ? (
                                            <ActivityIndicator size="small" color={colors.primary} />
                                        ) : actionType === 'MANAGE_MEMBERS' && item.department_id === selectedDept?.id ? (
                                            <TouchableOpacity
                                                onPress={() => handleRemoveMember(item.id, item.name)}
                                                disabled={isRemoving === item.id}
                                                style={[styles.selectIconBox, { backgroundColor: colors.error + '15' }]}
                                            >
                                                {isRemoving === item.id ? (
                                                    <ActivityIndicator size="small" color={colors.error} />
                                                ) : (
                                                    <Ionicons name="trash-outline" size={20} color={colors.error} />
                                                )}
                                            </TouchableOpacity>
                                        ) : (
                                            <View style={[styles.selectIconBox, { backgroundColor: colors.primary + '15' }]}>
                                                <Ionicons name={actionType === 'SET_HEAD' ? "checkmark-circle" : "add-circle"} size={20} color={colors.primary} />
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                )}
                                ListEmptyComponent={
                                    <View style={styles.emptySearchRow}>
                                        <Ionicons name="people-outline" size={48} color={colors.textSecondary} />
                                        <Text style={[styles.emptySearchText, { color: colors.textSecondary }]}>No employees found in this department</Text>
                                    </View>
                                }
                                contentContainerStyle={{ paddingBottom: 40 }}
                            />
                        )}
                    </View>
                </View>
            </Modal>

            <CustomAlert
                visible={alertVisible}
                title={alertTitle}
                message={alertMessage}
                type={alertType}
                onClose={() => setAlertVisible(false)}
                buttons={alertButtons || (onAlertConfirm ? [{ text: "OK", onPress: onAlertConfirm }] : undefined)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        paddingBottom: 20,
        paddingHorizontal: 24,
        borderBottomWidth: 1,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    backButton: {
        marginRight: 16,
    },
    backIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitleContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    headerSubtitle: {
        fontSize: 13,
        fontWeight: '500',
        marginTop: 2,
    },
    addButton: {
        width: 44,
        height: 44,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
        elevation: 4,
    },
    scrollContent: {
        padding: 24,
        paddingBottom: 40,
    },
    createCard: {
        borderRadius: 24,
        padding: 20,
        marginBottom: 24,
        elevation: 10,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.08,
        shadowRadius: 20,
    },
    createCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    createIconBg: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    createTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    inputWrapper: {
        marginBottom: 20,
    },
    inputLabel: {
        fontSize: 10,
        fontWeight: '800',
        marginBottom: 8,
        letterSpacing: 1,
    },
    input: {
        borderRadius: 14,
        padding: 16,
        fontSize: 15,
        fontWeight: '600',
        borderWidth: 1.5,
    },
    createButton: {
        height: 56,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    createButtonInner: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    createButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
    createButtonDisabled: {
        opacity: 0.6,
    },
    section: {
        flex: 1,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        paddingHorizontal: 4,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1.2,
    },
    badge: {
        marginLeft: 10,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    badgeText: {
        fontSize: 11,
        fontWeight: 'bold',
    },
    loadingContainer: {
        padding: 60,
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '500',
    },
    deptCard: {
        borderRadius: 22,
        marginBottom: 16,
        elevation: 4,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.06,
        shadowRadius: 12,
    },
    deptCardContent: {
        padding: 16,
    },
    deptMainArea: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    deptIconBox: {
        width: 48,
        height: 48,
        borderRadius: 14,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    deptTextInfo: {
        flex: 1,
    },
    deptNameText: {
        fontSize: 17,
        fontWeight: '700',
        marginBottom: 6,
    },
    deptMetaTags: {
        flexDirection: 'row',
    },
    metaTag: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    metaTagText: {
        fontSize: 11,
        fontWeight: '600',
        marginLeft: 4,
    },
    divider: {
        height: 1,
        marginVertical: 16,
        opacity: 0.3,
    },
    deptFooterArea: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    headDisplay: {
        flex: 1,
        marginRight: 12,
    },
    displayLabel: {
        fontSize: 9,
        fontWeight: '800',
        letterSpacing: 0.5,
        marginBottom: 8,
    },
    headTag: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headAvatarSmall: {
        width: 24,
        height: 24,
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8,
    },
    headAvatarChar: {
        color: '#fff',
        fontSize: 10,
        fontWeight: 'bold',
    },
    headNameText: {
        fontSize: 13,
        fontWeight: '600',
    },
    unassignedText: {
        fontSize: 12,
        fontWeight: '500',
        fontStyle: 'italic',
    },
    deptActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    mgmtActions: {
        flexDirection: 'row',
        gap: 8,
    },
    actionIconButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptyContainer: {
        alignItems: 'center',
        padding: 40,
        borderRadius: 28,
        marginTop: 20,
    },
    emptyIconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    emptyTitleText: {
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 8,
    },
    emptySubtitleText: {
        fontSize: 14,
        textAlign: 'center',
        lineHeight: 20,
    },
    modalBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    premiumModal: {
        borderTopLeftRadius: 32,
        borderTopRightRadius: 32,
        height: '85%',
        padding: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 20,
    },
    modalBar: {
        width: 40,
        height: 5,
        backgroundColor: '#e2e8f0',
        borderRadius: 10,
        alignSelf: 'center',
        marginBottom: 20,
    },
    modalHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 24,
    },
    modalTitleText: {
        fontSize: 22,
        fontWeight: '800',
        letterSpacing: -0.5,
    },
    modalSubtitleText: {
        fontSize: 13,
        fontWeight: '500',
        marginTop: 4,
    },
    closeBtn: {
        padding: 4,
    },
    premiumSearch: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        paddingHorizontal: 16,
        marginBottom: 20,
        height: 54,
    },
    premiumSearchInput: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600',
    },
    modalLoading: {
        marginTop: 60,
    },
    premiumUserItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 14,
        borderBottomWidth: 1,
    },
    userAvatarBox: {
        width: 48,
        height: 48,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    userAvatarChar: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    userMainInfo: {
        flex: 1,
    },
    userNameText: {
        fontSize: 16,
        fontWeight: '700',
    },
    userEmailText: {
        fontSize: 13,
        marginTop: 2,
    },
    selectIconBox: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    emptySearchRow: {
        alignItems: 'center',
        padding: 40,
        marginTop: 20,
    },
    emptySearchText: {
        marginTop: 12,
        fontSize: 14,
        textAlign: 'center',
        fontWeight: '500',
    },
});
