import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView, TouchableOpacity, Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/services/api';

export default function EmployeeDetailsScreen() {
    const { id, employeeData } = useLocalSearchParams();
    const router = useRouter();
    const [employee, setEmployee] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (employeeData) {
            try {
                const parsed = typeof employeeData === 'string' ? JSON.parse(employeeData) : employeeData;
                setEmployee(parsed);
                // If we have data passed in, we can show it immediately, but we might still want to fetch fresh data
                if (!id) setLoading(false);
            } catch (e) {
                console.error("Failed to parse employeeData:", e);
            }
        }

        if (id) {
            fetchEmployeeDetails();
        } else if (!employeeData) {
            setError("No employee ID provided");
            setLoading(false);
        }
    }, [id, employeeData]);

    const fetchEmployeeDetails = async () => {
        try {
            // Don't set loading to true if we already have data (silent update)
            if (!employee) setLoading(true);

            console.log(`Fetching fresh details for employee ID: ${id}`);
            // Try different possible endpoints
            let data;
            try {
                const response = await api.get(`/api/users/${id}`);
                data = response.data;
            } catch (e: any) {
                console.log(`Failed to fetch from /api/users/${id} (Status: ${e?.response?.status}). Trying /api/employees/${id}`);

                // If the first one failed, try the second one
                try {
                    const response = await api.get(`/api/employees/${id}`);
                    data = response.data;
                } catch (e2: any) {
                    console.log(`Failed to fetch from /api/employees/${id} (Status: ${e2?.response?.status})`);
                    throw e2; // Throw the error to be caught by the outer catch
                }
            }

            console.log("Fresh Employee Details:", data);
            const responseData = data as any;
            const freshData = responseData.data || responseData;

            // Merge with existing data (fresh data takes precedence)
            setEmployee((prev: any) => ({ ...prev, ...freshData }));
        } catch (err: any) {
            console.error("Failed to fetch employee details:", err?.message);
            // Don't show error if we already have data from params
            if (!employee && !employeeData) {
                setError("Failed to load employee details.");
            }
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#008751" />
                <Text style={styles.loadingText}>Loading employee details...</Text>
            </View>
        );
    }

    if (error || !employee) {
        return (
            <View style={styles.center}>
                <Ionicons name="alert-circle" size={50} color="#ef4444" />
                <Text style={styles.errorText}>{error || "Employee not found"}</Text>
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
                    <Text style={styles.headerTitle}>Employee Details</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.card}>
                <View style={styles.avatarContainer}>
                    {employee.profile_pic_url ? (
                        <Image source={{ uri: employee.profile_pic_url }} style={styles.avatarImage} />
                    ) : (
                        <View style={styles.avatarPlaceholder}>
                            <Text style={styles.avatarText}>
                                {employee.name ? employee.name.charAt(0).toUpperCase() : "U"}
                            </Text>
                        </View>
                    )}
                </View>

                <Text style={styles.employeeName}>{employee.name || "Unknown Name"}</Text>
                <Text style={styles.employeeRole}>{employee.role || "Employee"}</Text>

                <View style={styles.divider} />

                {/* Contact Information */}
                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Contact Information</Text>

                    <View style={styles.infoRow}>
                        <Ionicons name="mail-outline" size={20} color="#008751" />
                        <View style={styles.infoContent}>
                            <Text style={styles.infoLabel}>Email</Text>
                            <Text style={styles.infoValue}>{employee.email || "N/A"}</Text>
                        </View>
                    </View>

                    <View style={styles.infoRow}>
                        <Ionicons name="call-outline" size={20} color="#008751" />
                        <View style={styles.infoContent}>
                            <Text style={styles.infoLabel}>Phone</Text>
                            <Text style={styles.infoValue}>{employee.phone || "N/A"}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.divider} />

                {/* Personal Information */}
                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Personal Information</Text>

                    <View style={styles.infoRow}>
                        <Ionicons name="calendar-outline" size={20} color="#008751" />
                        <View style={styles.infoContent}>
                            <Text style={styles.infoLabel}>Date of Birth</Text>
                            <Text style={styles.infoValue}>{employee.dob || "N/A"}</Text>
                        </View>
                    </View>

                    <View style={styles.infoRow}>
                        <Ionicons name="briefcase-outline" size={20} color="#008751" />
                        <View style={styles.infoContent}>
                            <Text style={styles.infoLabel}>Department</Text>
                            <Text style={styles.infoValue}>{employee.department || employee.department_id || "N/A"}</Text>
                        </View>
                    </View>
                </View>

                {/* Branch Information */}
                {employee.branch && (
                    <>
                        <View style={styles.divider} />
                        <View style={styles.section}>
                            <Text style={styles.sectionHeader}>Branch Information</Text>

                            <View style={styles.infoRow}>
                                <Ionicons name="business-outline" size={20} color="#008751" />
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoLabel}>Branch Name</Text>
                                    <Text style={styles.infoValue}>{employee.branch.name || "N/A"}</Text>
                                </View>
                            </View>

                            <View style={styles.infoRow}>
                                <Ionicons name="location-outline" size={20} color="#008751" />
                                <View style={styles.infoContent}>
                                    <Text style={styles.infoLabel}>Location</Text>
                                    <Text style={styles.infoValue}>{employee.branch.location_city || "N/A"}</Text>
                                </View>
                            </View>
                        </View>
                    </>
                )}
            </View>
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
    avatarContainer: {
        marginBottom: 15,
    },
    avatarImage: {
        width: 100,
        height: 100,
        borderRadius: 50,
    },
    avatarPlaceholder: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        fontSize: 40,
        fontWeight: 'bold',
        color: '#008751',
    },
    employeeName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#333',
        textAlign: 'center',
        marginBottom: 5,
    },
    employeeRole: {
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
    section: {
        width: '100%',
    },
    sectionHeader: {
        fontSize: 14,
        fontWeight: '600',
        color: '#999',
        marginBottom: 15,
        textTransform: 'uppercase',
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    infoContent: {
        marginLeft: 15,
        flex: 1,
    },
    infoLabel: {
        fontSize: 12,
        color: '#999',
        marginBottom: 2,
    },
    infoValue: {
        fontSize: 16,
        color: '#333',
        fontWeight: '500',
    },
});
