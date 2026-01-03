import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getBranchDetails, deleteBranch, getBranchEmployees, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';



export default function BranchDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const [branch, setBranch] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [showDebug, setShowDebug] = useState(false);

    useEffect(() => {
        loadBranchDetails();
    }, [id]);

    const loadBranchDetails = async () => {
        if (!id) {
            setError('No branch ID provided');
            setLoading(false);
            return;
        }

        try {
            setLoading(true);
            setError(null);

            // Use the actual logged-in user token
            const token = await getToken();

            if (!token) {
                setError('You must be logged in to view branch details');
                setLoading(false);
                return;
            }

            console.log(`🔑 AUTH SYNC: Token ending in ...${token.slice(-10)}`);
            setAuthToken(token);

            console.log('Fetching branch details for ID:', id);
            const response = await getBranchDetails(id as string);

            console.log('API response:', response);

            if (!response || !response.data) {
                throw new Error('Invalid response from server');
            }

            const { data } = response as any;

            if (!data) {
                throw new Error('No branch data received');
            }

            // Unwrap the response if it's nested (e.g. { status: "success", data: { ... } })
            let branchData = data.data || data;

            console.log('Unwrapped branch data:', JSON.stringify(branchData, null, 2));
            console.log('Initial branch data employees:', JSON.stringify(branchData.employees, null, 2));

            // Explicitly fetch employees for this branch
            try {
                console.log('Fetching employees for branch...');
                const empResponse = await getBranchEmployees(id as string) as any;

                let employeesData: any[] = [];
                let total = 0;
                let foundNewData = false;

                if (empResponse?.data) {
                    if (Array.isArray(empResponse.data)) {
                        employeesData = empResponse.data;
                        total = employeesData.length;
                        foundNewData = true;
                    } else if (empResponse.data.data && Array.isArray(empResponse.data.data)) {
                        employeesData = empResponse.data.data;
                        total = empResponse.data.total || employeesData.length;
                        foundNewData = true;
                    }
                }

                console.log(`Fetch employees endpoint returned ${employeesData.length} employees`);

                // Logic: If we found employees from the specific endpoint, use them.
                // If we didn't (or it failed), but the original branch details had employees, keep those.

                const existingEmployees = branchData.employees?.data || (Array.isArray(branchData.employees) ? branchData.employees : []);
                const hasExisting = existingEmployees.length > 0;

                if (foundNewData && employeesData.length > 0) {
                    console.log("Using employees from getBranchEmployees endpoint");
                    branchData = {
                        ...branchData,
                        employees: {
                            total: total,
                            count: employeesData.length,
                            data: employeesData
                        }
                    };
                } else if (hasExisting) {
                    console.log(`Keeping ${existingEmployees.length} employees from initial branch details`);
                    // Ensure structure is normalized for the renderer
                    if (!branchData.employees.data && Array.isArray(branchData.employees)) {
                        branchData.employees = {
                            total: branchData.employees.length,
                            count: branchData.employees.length,
                            data: branchData.employees
                        };
                    }
                } else {
                    console.log("No employees found in either source");
                }

            } catch (empErr: any) {
                // Check if we have existing data to fall back on
                const existingEmployees = branchData.employees?.data || (Array.isArray(branchData.employees) ? branchData.employees : []);
                console.log('Catch block - Existing employees count:', existingEmployees.length);

                if (existingEmployees.length > 0) {
                    console.log(`⚠️ Employee endpoint failed (${empErr.message}), but using ${existingEmployees.length} employees from main branch details.`);
                } else {
                    console.warn('Failed to fetch branch employees and no existing data found:', empErr.message);
                }
            }

            console.log('Final Branch data:', JSON.stringify(branchData, null, 2));
            setBranch(branchData);
        } catch (err: any) {
            console.error('Error loading branch details:', err);
            const serverMessage = err?.response?.data?.message || err?.message || 'Failed to load branch details';
            setError(serverMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!id) {
            Alert.alert('Error', 'No branch ID available');
            return;
        }

        Alert.alert(
            'Delete Branch',
            'Are you sure you want to delete this branch? This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setDeleting(true);
                            console.log('Deleting branch with ID:', id);

                            const response = await deleteBranch(id as string);
                            console.log('Delete response:', response);

                            Alert.alert('Success', 'Branch deleted successfully', [
                                {
                                    text: 'OK',
                                    onPress: () => {
                                        try {
                                            router.back();
                                        } catch (navError) {
                                            console.error('Navigation error:', navError);
                                            router.replace('/dashboard' as any);
                                        }
                                    }
                                }
                            ]);
                        } catch (err: any) {
                            console.error('❌ Delete error occurred');
                            console.error('Status:', err?.response?.status);
                            console.error('Message:', err?.message);
                            console.error('Server data:', err?.response?.data);
                            console.error('URL:', err?.config?.url);

                            // Provide detailed error message based on status code
                            let errorMessage = 'Failed to delete branch';

                            if (err?.response?.status === 500) {
                                const errorData = err?.response?.data;
                                const technicalError = errorData?.error || '';
                                const serverMsg = errorData?.message || '';

                                console.error('🔴 500 Error details:', errorData);

                                if (technicalError && typeof technicalError === 'string' && technicalError.includes('foreign key constraint') && technicalError.includes('attendances')) {
                                    errorMessage = 'Cannot delete this branch because there are existing attendance records linked to it. These records must be cleared by a database administrator first.';
                                } else if (technicalError && typeof technicalError === 'string' && technicalError.includes('foreign key constraint') && technicalError.includes('users')) {
                                    errorMessage = 'Cannot delete this branch because there are employees assigned to it. Please reassign or remove all employees from this branch first.';
                                } else {
                                    errorMessage = serverMsg || technicalError || 'Server error: Unable to delete branch due to associated data.';
                                }
                            } else if (err?.response?.status === 403) {
                                errorMessage = 'Permission denied. You cannot delete this branch.';
                            } else if (err?.response?.status === 404) {
                                errorMessage = 'Branch not found or already deleted.';
                            } else if (err?.response?.data?.message) {
                                errorMessage = err.response.data.message;
                            } else if (err?.message) {
                                errorMessage = err.message;
                            }

                            Alert.alert('Delete Failed', errorMessage);
                        } finally {
                            setDeleting(false);
                        }
                    },
                },
            ]
        );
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
                <Text style={styles.errorText}>{error || 'Branch not found'}</Text>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <Text style={styles.backButtonText}>Go Back</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return (
        <View style={styles.mainContainer}>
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

            <ScrollView contentContainerStyle={styles.scrollContent}>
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
                    {(() => {
                        // Robustly determine the employees array
                        let employeesList: any[] = [];
                        if (branch.employees) {
                            if (Array.isArray(branch.employees)) {
                                employeesList = branch.employees;
                            } else if (Array.isArray(branch.employees.data)) {
                                employeesList = branch.employees.data;
                            } else if (branch.employees.employees && Array.isArray(branch.employees.employees)) {
                                // Handle potential double nesting
                                employeesList = branch.employees.employees;
                            }
                        }

                        console.log("Rendering employees list, count:", employeesList.length);

                        if (employeesList.length > 0) {
                            return employeesList.map((emp: any, index: number) => (
                                <TouchableOpacity
                                    key={emp.id || index}
                                    style={styles.employeeItem}
                                    onPress={() => {
                                        try {
                                            if (!emp.id) {
                                                Alert.alert('Error', 'Employee ID not available');
                                                return;
                                            }
                                            router.push({
                                                pathname: `/employee/${emp.id}` as any,
                                                params: { employeeData: JSON.stringify(emp) }
                                            });
                                        } catch (navError) {
                                            console.error('Navigation error:', navError);
                                            Alert.alert('Error', 'Failed to navigate to employee details');
                                        }
                                    }}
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
                            ));
                        } else {
                            return (
                                <View style={styles.emptyState}>
                                    <Ionicons name="people-outline" size={48} color="#ccc" />
                                    <Text style={styles.emptyStateText}>No employees assigned to this branch yet.</Text>
                                </View>
                            );
                        }
                    })()}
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
        </View>
    );
}

const styles = StyleSheet.create({
    mainContainer: {
        flex: 1,
        backgroundColor: '#f5f5f5',

    },
    scrollContent: {
        padding: 20,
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
        padding: 20,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
        marginTop: 50,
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
