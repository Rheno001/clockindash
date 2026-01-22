import AuthenticatedImage from '@/components/AuthenticatedImage';
import { useTheme } from '@/contexts/ThemeContext';
import { api, getImageUrl } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function EmployeeDetailsScreen() {
    const { id, employeeData } = useLocalSearchParams();
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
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
            // Try the correct endpoint directly
            const response = await api.get(`/api/lookups/users/${id}`);
            const data = response.data;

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
            <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading employee details...</Text>
            </SafeAreaView>
        );
    }

    if (error || !employee) {
        return (
            <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <Ionicons name="alert-circle" size={50} color={colors.error || "#ef4444"} />
                <Text style={[styles.errorText, { color: colors.error || "#ef4444" }]}>{error || "Employee not found"}</Text>
                <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.primary }]} onPress={() => router.back()}>
                    <Text style={styles.backButtonText}>Go Back</Text>
                </TouchableOpacity>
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
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.headerBack} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Employee Details</Text>
                </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={[styles.container, { backgroundColor: colors.background }]}>

                <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                    <View style={styles.avatarContainer}>
                        {employee.profile_pic_url || employee.url ? (
                            <AuthenticatedImage uri={getImageUrl(employee.profile_pic_url || employee.url)} style={styles.avatarImage} />
                        ) : (
                            <View style={[styles.avatarPlaceholder, { backgroundColor: actualTheme === 'dark' ? colors.primary + '20' : '#e6f4ea' }]}>
                                <Text style={[styles.avatarText, { color: colors.primary }]}>
                                    {employee.name ? employee.name.charAt(0).toUpperCase() : "U"}
                                </Text>
                            </View>
                        )}
                    </View>

                    <Text style={[styles.employeeName, { color: colors.text }]}>{employee.name || "Unknown Name"}</Text>
                    <Text style={[styles.employeeRole, { color: colors.textSecondary }]}>{employee.role || "Employee"}</Text>

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />

                    {/* Contact Information */}
                    <View style={styles.section}>
                        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Contact Information</Text>

                        <View style={styles.infoRow}>
                            <Ionicons name="mail-outline" size={20} color={colors.primary} />
                            <View style={styles.infoContent}>
                                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Email</Text>
                                <Text style={[styles.infoValue, { color: colors.text }]}>{employee.email || "N/A"}</Text>
                            </View>
                        </View>

                        <View style={styles.infoRow}>
                            <Ionicons name="call-outline" size={20} color={colors.primary} />
                            <View style={styles.infoContent}>
                                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Phone</Text>
                                <Text style={[styles.infoValue, { color: colors.text }]}>{employee.phone || "N/A"}</Text>
                            </View>
                        </View>
                    </View>

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />

                    {/* Personal Information */}
                    <View style={styles.section}>
                        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Personal Information</Text>

                        <View style={styles.infoRow}>
                            <Ionicons name="calendar-outline" size={20} color={colors.primary} />
                            <View style={styles.infoContent}>
                                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Date of Birth</Text>
                                <Text style={[styles.infoValue, { color: colors.text }]}>{employee.dob || "N/A"}</Text>
                            </View>
                        </View>

                        <View style={styles.infoRow}>
                            <Ionicons name="briefcase-outline" size={20} color={colors.primary} />
                            <View style={styles.infoContent}>
                                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Department</Text>
                                <Text style={[styles.infoValue, { color: colors.text }]}>
                                    {typeof employee.department === 'object' && employee.department !== null
                                        ? employee.department.name
                                        : (employee.department || employee.department_id || "N/A")}
                                </Text>
                            </View>
                        </View>
                    </View>

                    {/* Branch Information */}
                    {employee.branch && (
                        <>
                            <View style={[styles.divider, { backgroundColor: colors.border }]} />
                            <View style={styles.section}>
                                <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Branch Information</Text>

                                <View style={styles.infoRow}>
                                    <Ionicons name="business-outline" size={20} color={colors.primary} />
                                    <View style={styles.infoContent}>
                                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Branch Name</Text>
                                        <Text style={[styles.infoValue, { color: colors.text }]}>{employee.branch.name || "N/A"}</Text>
                                    </View>
                                </View>

                                <View style={styles.infoRow}>
                                    <Ionicons name="location-outline" size={20} color={colors.primary} />
                                    <View style={styles.infoContent}>
                                        <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Location</Text>
                                        <Text style={[styles.infoValue, { color: colors.text }]}>{employee.branch.location_city || "N/A"}</Text>
                                    </View>
                                </View>
                            </View>
                        </>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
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
        fontSize: 16,
    },
    errorText: {
        marginTop: 10,
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
    },
    headerBack: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginLeft: 10,
    },
    backButton: {
        paddingHorizontal: 20,
        paddingVertical: 10,
        borderRadius: 8,
    },
    backButtonText: {
        color: '#fff',
        fontWeight: 'bold',
    },
    card: {
        borderRadius: 16,
        padding: 25,
        alignItems: 'center',
        elevation: 4,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    avatarContainer: {
        marginBottom: 20,
    },
    avatarImage: {
        width: 120,
        height: 120,
        borderRadius: 60,
    },
    avatarPlaceholder: {
        width: 120,
        height: 120,
        borderRadius: 60,
        justifyContent: 'center',
        alignItems: 'center',
    },
    avatarText: {
        fontSize: 48,
        fontWeight: 'bold',
    },
    employeeName: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 5,
    },
    employeeRole: {
        fontSize: 16,
        marginBottom: 20,
    },
    divider: {
        height: 1,
        width: '100%',
        marginVertical: 20,
    },
    section: {
        width: '100%',
        marginBottom: 10,
    },
    sectionHeader: {
        fontSize: 14,
        fontWeight: 'bold',
        textTransform: 'uppercase',
        marginBottom: 15,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 15,
    },
    infoContent: {
        marginLeft: 15,
    },
    infoLabel: {
        fontSize: 12,
        marginBottom: 2,
    },
    infoValue: {
        fontSize: 16,
        fontWeight: '500',
    },
});
