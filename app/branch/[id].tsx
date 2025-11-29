import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getBranchDetails, deleteBranch, getBranchEmployees } from '../services/api';
import { Ionicons } from '@expo/vector-icons';
import { Alert } from 'react-native';

export default function BranchDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [branch, setBranch] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showDebug, setShowDebug] = useState(false);

    useEffect(() => {
        if (id) {
            fetchDetails();
        }
    }, [id]);

    const fetchDetails = async () => {
        try {
            setLoading(true);
            console.log(`Fetching details for branch ID: ${id}`);
            const { data } = await getBranchDetails(id as string);
            console.log("Branch Details:", data);
            const responseData = data as any;
            let branchData = responseData.data || responseData;

            // If employees data is missing or empty, try fetching specifically
            if (!branchData.employees || !branchData.employees.data || branchData.employees.data.length === 0) {
                try {
                    console.log("Fetching employees separately...");
                    const { data: empData } = await getBranchEmployees(id as string) as any;
                    console.log("Employees Data:", empData);
                    const employees = empData.data || empData;
                    if (Array.isArray(employees)) {
                        branchData.employees = { ...branchData.employees, data: employees, count: employees.length };
                    } else if (employees.data && Array.isArray(employees.data)) {
                        branchData.employees = employees;
                    }
                } catch (empErr) {
                    console.log("Could not fetch employees separately or endpoint not available", empErr);
                }
            }

            setBranch(branchData);
        } catch (err) {
            console.error("Failed to fetch branch details:", err);
            setError("Failed to load branch details.");
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = () => {
        Alert.alert(
            "Delete Branch",
            "Are you sure you want to delete this branch? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: confirmDelete
                }
            ]
        );
    };

    const confirmDelete = async () => {
        try {
            setDeleting(true);
            await deleteBranch(id as string);
            Alert.alert("Success", "Branch deleted successfully", [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (err: any) {
            console.error("Failed to delete branch:", err);
            const status = err?.response?.status;
            if (status === 403) {
                Alert.alert("Permission Denied", "You do not have permission to delete this branch.");
            } else {
                Alert.alert("Error", "Failed to delete branch. Please try again.");
            }
        } finally {
            setDeleting(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#008751" />
                <Text style={styles.loadingText}>Loading branch details...</Text>
            </View>
        );
    }

    if (error || !branch) {
        return (
            <View style={styles.center}>
                <Ionicons name="alert-circle" size={50} color="#ef4444" />
                <Text style={styles.errorText}>{error || "Branch not found"}</Text>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <Text style={styles.backButtonText}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <ScrollView contentContainerStyle={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity style={styles.headerBack} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color="#333" />
                    <Text style={styles.headerTitle}>Branch Details</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleDelete} disabled={deleting}>
                    {deleting ? (
                        <ActivityIndicator size="small" color="#ef4444" />
                    ) : (
                        <Ionicons name="trash-outline" size={24} color="#ef4444" />
                    )}
                </TouchableOpacity>
            </View>

            <View style={styles.card}>
                <View style={styles.iconContainer}>
                    <Ionicons name="business" size={40} color="#008751" />
                </View>
                <Text style={styles.branchName}>{branch.name}</Text>
                <Text style={styles.branchAddress}>{branch.address}, {branch.location_city}</Text>

                <View style={styles.divider} />

                <View style={styles.statRow}>
                    <View style={styles.statItem}>
                        <Text style={styles.statLabel}>Total Employees</Text>
                        <Text style={styles.statValue}>{branch.employees?.total || branch.employees?.count || 0}</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Text style={styles.statLabel}>Radius</Text>
                        <Text style={styles.statValue}>{branch.radius_meters || "N/A"}m</Text>
                    </View>
                </View>

                <View style={styles.divider} />

                <Text style={styles.sectionHeader}>GPS Coordinates</Text>
                <View style={styles.gpsContainer}>
                    <Text style={styles.gpsLabel}>Latitude:</Text>
                    <Text style={styles.gpsValue}>{branch.gps_lat || "N/A"}</Text>
                </View>
                <View style={styles.gpsContainer}>
                    <Text style={styles.gpsLabel}>Longitude:</Text>
                    <Text style={styles.gpsValue}>{branch.gps_long || "N/A"}</Text>
                </View>
            </View>

            <View style={styles.employeeSection}>
                <Text style={styles.sectionTitle}>Employees</Text>
                {branch.employees?.data && branch.employees.data.length > 0 ? (
                    branch.employees.data.map((emp: any, index: number) => (
                        <TouchableOpacity
                            key={emp.id || index}
                            style={styles.employeeItem}
                            onPress={() => router.push({
                                pathname: `/employee/${emp.id}` as any,
                                params: { employeeData: JSON.stringify(emp) }
                            })}
                        >
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>
                                    {emp.name ? emp.name.charAt(0).toUpperCase() : "U"}
                                </Text>
                            </View>
                            <View style={styles.employeeInfo}>
                                <Text style={styles.employeeName}>{emp.name || "Unknown Name"}</Text>
                                <Text style={styles.employeeRole}>{emp.role || "Employee"}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color="#999" />
                        </TouchableOpacity>
                    ))
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="people-outline" size={48} color="#ccc" />
                        <Text style={styles.emptyStateText}>No employees assigned to this branch yet.</Text>
                    </View>
                )}
            </View>

            <TouchableOpacity style={styles.debugButton} onPress={() => setShowDebug(!showDebug)}>
                <Text style={styles.debugButtonText}>{showDebug ? "Hide Debug Info" : "Show Debug Info"}</Text>
            </TouchableOpacity>

            {showDebug && (
                <View style={styles.debugContainer}>
                    <Text style={styles.debugText}>{JSON.stringify(branch, null, 2)}</Text>
                </View>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        padding: 20,
        backgroundColor: '#f5f5f5',
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    loadingText: {
        marginTop: 10,
        color: '#666',
        fontSize: 16,
    },
    errorText: {
        marginTop: 10,
        color: '#ef4444',
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    headerBack: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginLeft: 10,
        color: '#333',
    },
    backButton: {
        backgroundColor: '#008751',
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    backButtonText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    card: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 25,
        alignItems: 'center',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 15,
    },
    branchName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#333',
        textAlign: 'center',
        marginBottom: 5,
    },
    branchAddress: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginBottom: 20,
    },
    divider: {
        width: '100%',
        height: 1,
        backgroundColor: '#eee',
        marginVertical: 20,
    },
    statRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        width: '100%',
    },
    statItem: {
        alignItems: 'center',
    },
    statLabel: {
        fontSize: 14,
        color: '#999',
        marginBottom: 5,
        textTransform: 'uppercase',
        fontWeight: '600',
    },
    statValue: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#008751',
    },
    sectionHeader: {
        alignSelf: 'flex-start',
        fontSize: 14,
        fontWeight: '600',
        color: '#999',
        marginBottom: 15,
        textTransform: 'uppercase',
    },
    gpsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        marginBottom: 10,
    },
    gpsLabel: {
        fontSize: 16,
        color: '#333',
        fontWeight: '600',
    },
    gpsValue: {
        fontSize: 16,
        color: '#666',
        fontFamily: 'monospace',
    },
    employeeSection: {
        marginTop: 25,
        marginBottom: 30,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 15,
        marginLeft: 5,
    },
    employeeItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    avatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    avatarText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#008751',
    },
    employeeInfo: {
        flex: 1,
    },
    employeeName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
    },
    employeeRole: {
        fontSize: 14,
        color: '#666',
        marginTop: 2,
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
        marginTop: 10,
        color: '#999',
        fontSize: 16,
        textAlign: 'center',
    },
    debugButton: {
        marginTop: 20,
        padding: 15,
        backgroundColor: '#333',
        borderRadius: 8,
        alignItems: 'center',
    },
    debugButtonText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    debugContainer: {
        marginTop: 10,
        padding: 15,
        backgroundColor: '#eee',
        borderRadius: 8,
    },
    debugText: {
        fontFamily: 'monospace',
        fontSize: 12,
        color: '#333',
    },
});
