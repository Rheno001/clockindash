import { useTheme } from '@/contexts/ThemeContext';
import { getToken, initAuthFromStore } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface User {
    id: string;
    name: string;
    email: string;
    role: string;
    phone: string;
    branch_id?: string;
    department?: string;
    created_at: string;
}

export default function DepartmentDetailScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const departmentName = params.name as string;
    const departmentId = params.id as string;
    const { colors, actualTheme } = useTheme();

    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const initialize = async () => {
            await initAuthFromStore();
            const token = await getToken();

            if (!token) {
                Alert.alert(
                    "Authentication Required",
                    "Please login to view department details.",
                    [{ text: "OK", onPress: () => router.push("/Login") }]
                );
                return;
            }

            fetchDepartmentUsers();
        };
        initialize();
    }, []);

    const fetchDepartmentUsers = async () => {
        try {
            setLoading(true);

            console.log(`Fetching details for department ID: ${departmentId}`);
            const { getDepartmentDetails } = await import('@/services/api');

            const response = await getDepartmentDetails(departmentId) as any;
            console.log("Department details response:", JSON.stringify(response.data, null, 2));

            // Parse the response structure: data.employees.data contains the array
            const departmentData = response.data?.data || response.data;
            const employeesData = departmentData?.employees;

            // Extract the employees array from the nested structure
            let employeesList: User[] = [];

            if (employeesData) {
                // Check if employees.data exists (paginated response)
                if (Array.isArray(employeesData.data)) {
                    employeesList = employeesData.data;
                }
                // Fallback: check if employees itself is an array
                else if (Array.isArray(employeesData)) {
                    employeesList = employeesData;
                }
            }

            console.log(`Found ${employeesList.length} employees in department`);
            setUsers(employeesList);

        } catch (error: any) {
            console.error("Failed to fetch department users:", error);
            const errorMsg = error?.response?.data?.message || "Failed to load department details.";
            Alert.alert("Error", errorMsg);
            setUsers([]);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <View style={styles.headerTextContainer}>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>{departmentName}</Text>
                    <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>Department Members</Text>
                </View>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {/* Stats Card */}
                <View style={[styles.statsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <View style={styles.statItem}>
                        <Ionicons name="people" size={32} color={colors.primary} />
                        <Text style={[styles.statValue, { color: colors.text }]}>{users.length}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Total Members</Text>
                    </View>
                </View>

                {/* Users List */}
                <View style={styles.section}>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>Department Members</Text>

                    {loading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color={colors.primary} />
                            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading members...</Text>
                        </View>
                    ) : users.length > 0 ? (
                        users.map((user, index) => (
                            <TouchableOpacity
                                key={user.id || index}
                                style={[styles.userCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                                onPress={() => router.push(`/employee/${user.id}`)}
                            >
                                <View style={[styles.userAvatar, { backgroundColor: actualTheme === 'dark' ? '#333' : '#e6f4ea' }]}>
                                    <Ionicons name="person" size={24} color={colors.primary} />
                                </View>
                                <View style={styles.userInfo}>
                                    <Text style={[styles.userName, { color: colors.text }]}>{user.name}</Text>
                                    <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{user.email}</Text>
                                    <View style={styles.userMeta}>
                                        <View style={[styles.roleBadge, { backgroundColor: colors.primary }]}>
                                            <Text style={styles.roleText}>{user.role}</Text>
                                        </View>
                                        <Text style={[styles.userDate, { color: colors.textSecondary }]}>
                                            Joined: {formatDate(user.created_at)}
                                        </Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                            </TouchableOpacity>
                        ))
                    ) : (
                        <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Ionicons name="people-outline" size={64} color={colors.textSecondary} />
                            <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>No members found</Text>
                            <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
                                This could mean:{'\n'}
                                • No users have registered with this department yet{'\n'}
                                • Users need to register via the Registration screen{'\n'}
                                • Make sure to select &quot;{departmentName}&quot; when registering
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
    },
    backButton: {
        marginRight: 15,
    },
    headerTextContainer: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: '#333',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#666',
        marginTop: 2,
    },
    scrollContent: {
        padding: 20,
    },
    statsCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 25,
        marginBottom: 20,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        alignItems: 'center',
    },
    statItem: {
        alignItems: 'center',
    },
    statValue: {
        fontSize: 36,
        fontWeight: 'bold',
        color: '#333',
        marginTop: 10,
    },
    statLabel: {
        fontSize: 14,
        color: '#666',
        marginTop: 5,
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#333',
        marginBottom: 15,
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
    userCard: {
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
    userAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 4,
    },
    userEmail: {
        fontSize: 14,
        color: '#666',
        marginBottom: 6,
    },
    userMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    roleBadge: {
        backgroundColor: '#008751',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 12,
    },
    roleText: {
        fontSize: 12,
        color: '#fff',
        fontWeight: '600',
    },
    userDate: {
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
        textAlign: 'center',
    },
});
