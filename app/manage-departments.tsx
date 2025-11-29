import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { getDepartments, createDepartment } from './services/api';
import { saveToken } from './services/auth';

export default function DepartmentManagementScreen() {
    const router = useRouter();
    const [departments, setDepartments] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [creating, setCreating] = useState(false);
    const [newDepartmentName, setNewDepartmentName] = useState('');
    const [showCreateForm, setShowCreateForm] = useState(false);

    useEffect(() => {
        // Set the admin token
        const adminToken = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjllNzU5MGFiLWI0NDgtNGExNC04NTg5LWQ2ZjU5ZjkwMjJmZiIsImlhdCI6MTc2MzU1MzkxMCwiZXhwIjoxNzY2MTQ1OTEwfQ.xsOsguXD5AwOH3aGYPKDac24C50vwEkR8mFc7-ZLh00";
        saveToken(adminToken);
        fetchDepartments();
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
            const { data } = await createDepartment({ name: newDepartmentName.trim() }) as any;
            console.log("Created department:", data);

            Alert.alert("Success", "Department created successfully");
            setNewDepartmentName('');
            setShowCreateForm(false);
            fetchDepartments(); // Refresh the list
        } catch (error: any) {
            console.error("Failed to create department:", error);
            const errorMsg = error?.response?.data?.message || "Failed to create department";
            Alert.alert("Error", errorMsg);
        } finally {
            setCreating(false);
        }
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
                        departments.map((dept, index) => (
                            <View key={dept.id || index} style={styles.departmentCard}>
                                <View style={styles.departmentIcon}>
                                    <Ionicons name="briefcase" size={24} color="#008751" />
                                </View>
                                <View style={styles.departmentInfo}>
                                    <Text style={styles.departmentName}>{dept.name}</Text>
                                    <Text style={styles.departmentDate}>
                                        Created: {new Date(dept.created_at).toLocaleDateString()}
                                    </Text>
                                </View>
                            </View>
                        ))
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
