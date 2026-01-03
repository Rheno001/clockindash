import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getDepartments, createDepartment, deleteDepartment, setAuthToken } from '@/services/api';
import { getToken, saveToken, initAuthFromStore } from '@/services/auth';
import { useAuth } from '@/contexts/AuthContext';

export default function DepartmentManagementScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const [departments, setDepartments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const [newDepartmentName, setNewDepartmentName] = useState('');
    const [showCreateForm, setShowCreateForm] = useState(false);

    useEffect(() => {
        // Initialize authentication and fetch data
        const initializeAuth = async () => {
            await initAuthFromStore();
            const token = await getToken();

            if (!token) {
                Alert.alert(
                    "Authentication Required",
                    "Please login with an admin account to manage departments.",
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
                Alert.alert(
                    "Session Expired",
                    "Your session is invalid or expired. Please login again.",
                    [{ text: "Login", onPress: () => router.push("/Login") }]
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
                                            <Text style={styles.departmentDate}>
                                                Created: {new Date(dept.created_at).toLocaleDateString()}
                                            </Text>
                                        </View>
                                        <Ionicons name="chevron-forward" size={20} color="#ccc" />
                                    </TouchableOpacity>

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
});
