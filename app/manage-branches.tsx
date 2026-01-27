import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getBranchDetails, getBranches, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Employee {
    id: string;
    name: string;
    email: string;
    role: string;
    phone?: string;
}

interface Branch {
    id: string;
    name: string;
    address: string;
    location_city: string;
    gps_lat: string;
    gps_long: string;
    radius_meters: number;
    created_at: string;
    employees?: {
        total?: number;
        count?: number;
        data?: Employee[];
    };
}

export default function BranchesScreen() {
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const { userRole } = useAuth();
    const [branches, setBranches] = useState<Branch[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Alert State
    const [alertConfig, setAlertConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        type: AlertType;
        buttons?: { text: string; onPress?: () => void; style?: "default" | "cancel" | "destructive" }[];
    }>({
        visible: false,
        title: '',
        message: '',
        type: 'info'
    });

    const triggerAlert = (title: string, message: string, type: AlertType = 'info', buttons?: any[]) => {
        setAlertConfig({
            visible: true,
            title,
            message,
            type,
            buttons
        });
    };

    const AlertComponent = () => (
        <CustomAlert
            visible={alertConfig.visible}
            title={alertConfig.title}
            message={alertConfig.message}
            type={alertConfig.type}
            buttons={alertConfig.buttons}
            onClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
        />
    );



    useEffect(() => {
        loadBranches();
    }, []);

    const loadBranches = async () => {
        try {
            setLoading(true);
            setError(null);

            // Use the actual logged-in user token
            const token = await getToken();
            if (!token) {
                setError('Authentication required. Please login again.');
                setLoading(false);
                return;
            }


            setAuthToken(token);



            let response;
            try {
                response = await getBranches();
            } catch (e) {
                console.warn("Primary branch fetch failed");
            }

            if (!response) {

                const { api } = await import('@/services/api');
                response = await api.get('/api/branches');
            }



            let branchesData: Branch[] = [];

            // Parse response - handle different response structures
            if (response && typeof response === 'object') {
                if ('data' in response) {
                    const data = (response as any).data;

                    if (data && typeof data === 'object' && 'data' in data) {
                        // Nested structure: { data: { data: [...] } }
                        branchesData = data.data;
                    } else if (Array.isArray(data)) {
                        // Array structure: { data: [...] }
                        branchesData = data;
                    } else if (data && typeof data === 'object') {
                        // Single object or object with branches property
                        branchesData = data.branches || [data];
                    }
                } else if (Array.isArray(response)) {
                    branchesData = response;
                }
            }



            // Fetch employees for each branch
            const branchesWithEmployees = await Promise.all(
                branchesData.map(async (branch) => {
                    try {
                        // Use getBranchDetails which returns branch info + employees
                        const response = await getBranchDetails(branch.id, { limit: 100 }) as any;

                        // Backend returns { status: "success", data: { ...branch, employees: { data: [...] } } }
                        const detailedBranch = response?.data?.data || response?.data;

                        if (detailedBranch) {
                            return detailedBranch;
                        }

                        // Fallback
                        return branch;
                    } catch (empErr) {
                        console.warn(`Failed to fetch employees for branch ${branch.name}:`, empErr);
                        return branch; // Return branch without extra employee info if fetch fails
                    }
                })
            );

            setBranches(branchesWithEmployees);

            // Log each branch with employee count
            branchesWithEmployees.forEach((branch, index) => {
                const employeeCount = branch.employees?.total || branch.employees?.count || branch.employees?.data?.length || 0;

            });

        } catch (err: any) {
            console.error("❌ Failed to load branches:", err?.message);
            console.error("Error status:", err?.response?.status);
            console.error("Error data:", err?.response?.data);

            const errorMessage = err?.response?.data?.message || err?.message || 'Failed to load branches';
            setError(errorMessage);

            triggerAlert(
                'Error Loading Branches',
                errorMessage,
                'error',
                [
                    { text: 'Retry', onPress: loadBranches },
                    { text: 'Cancel', style: 'cancel' }
                ]
            );
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        loadBranches();
    };

    const handleBranchPress = (branch: Branch) => {
        router.push({
            pathname: `/branch/${branch.id}` as any,
        });
    };

    const getTotalEmployees = () => {
        return branches.reduce((total, branch) => {
            return total + (branch.employees?.total || branch.employees?.count || branch.employees?.data?.length || 0);
        }, 0);
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity style={styles.headerBack} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                        <Text style={[styles.headerTitle, { color: colors.text }]}>All Branches</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading branches...</Text>
                </View>
                <AlertComponent />
            </SafeAreaView>
        );
    }

    if (error && branches.length === 0) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    <TouchableOpacity style={styles.headerBack} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={24} color={colors.text} />
                        <Text style={[styles.headerTitle, { color: colors.text }]}>All Branches</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.errorContainer}>
                    <Ionicons name="alert-circle" size={60} color={colors.error} />
                    <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
                    <TouchableOpacity style={[styles.retryButton, { backgroundColor: colors.primary }]} onPress={loadBranches}>
                        <Text style={styles.retryButtonText}>Retry</Text>
                    </TouchableOpacity>
                </View>
                <AlertComponent />
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />

            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity style={styles.headerBack} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                    <Text style={[styles.headerTitle, { color: colors.text }]}>All Branches</Text>
                </TouchableOpacity>
                <View style={styles.headerActions}>
                    {userRole !== 'CEO' && (
                        <TouchableOpacity
                            style={styles.createButton}
                            onPress={() => router.push('/create-branch')}
                            activeOpacity={0.8}
                        >
                            {/* <Ionicons name="add-circle" size={22} color="#fff" style={{ marginRight: 6 }} />
                            <Text style={styles.createButtonText}>Create Branch</Text> */}
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity onPress={handleRefresh} style={styles.refreshButton}>
                        <Ionicons name="refresh" size={24} color={colors.text} />
                    </TouchableOpacity>
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} tintColor={colors.primary} />
                }
            >
                {/* Summary Card */}
                <View style={[styles.summaryCard, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                    <View style={styles.summaryRow}>
                        <View style={styles.summaryItem}>
                            <Ionicons name="business" size={32} color={colors.primary} />
                            <Text style={[styles.summaryValue, { color: colors.primary }]}>{branches.length}</Text>
                            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Branches</Text>
                        </View>
                        <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.summaryItem}>
                            <Ionicons name="people" size={32} color={colors.primary} />
                            <Text style={[styles.summaryValue, { color: colors.primary }]}>{getTotalEmployees()}</Text>
                            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Employees</Text>
                        </View>
                    </View>
                </View>

                {/* Branches List */}
                <View style={styles.branchesSection}>
                    <View style={styles.sectionHeaderRow}>
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>Branches</Text>
                        {userRole !== 'CEO' && (
                            <TouchableOpacity
                                style={[styles.createButtonInline, { backgroundColor: colors.primary }]}
                                onPress={() => router.push('/create-branch')}
                                activeOpacity={0.8}
                            >
                                <Ionicons name="add-circle" size={18} color="#fff" style={{ marginRight: 4 }} />
                                <Text style={styles.createButtonInlineText}>New Branch</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {branches.length === 0 ? (
                        <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Ionicons name="business-outline" size={64} color={colors.icon} />
                            <Text style={[styles.emptyStateText, { color: colors.textSecondary }]}>No branches found</Text>
                            <Text style={[styles.emptyStateSubtext, { color: colors.textSecondary }]}>
                                There are no branches registered in the system yet.
                            </Text>
                            <TouchableOpacity
                                style={[styles.emptyStateButton, { backgroundColor: colors.primary }]}
                                onPress={() => router.push('/create-branch')}
                            >
                                <Ionicons name="add" size={20} color="#fff" style={{ marginRight: 8 }} />
                                <Text style={styles.emptyStateButtonText}>Create Your First Branch</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        branches.map((branch) => {
                            const employeeCount = branch.employees?.total || branch.employees?.count || branch.employees?.data?.length || 0;
                            const employees = branch.employees?.data || [];

                            return (
                                <TouchableOpacity
                                    key={branch.id}
                                    style={[styles.branchCard, { backgroundColor: colors.card, shadowColor: colors.border }]}
                                    onPress={() => handleBranchPress(branch)}
                                >
                                    <View style={styles.branchHeader}>
                                        <View style={[styles.branchIcon, { backgroundColor: colors.primaryBackground }]}>
                                            <Ionicons name="business" size={24} color={colors.primary} />
                                        </View>
                                        <View style={styles.branchInfo}>
                                            <Text style={[styles.branchName, { color: colors.text }]}>{branch.name}</Text>
                                            <View style={styles.locationRow}>
                                                <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                                                <Text style={[styles.branchLocation, { color: colors.textSecondary }]}>
                                                    {branch.address}, {branch.location_city}
                                                </Text>
                                            </View>
                                        </View>
                                        <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                                    </View>

                                    {/* Employee Count */}
                                    <View style={styles.employeeStats}>
                                        <View style={[styles.statBadge, { backgroundColor: colors.background }]}>
                                            <Ionicons name="people" size={16} color={colors.primary} />
                                            <Text style={[styles.statText, { color: colors.textSecondary }]}>
                                                {employeeCount} {employeeCount === 1 ? 'Employee' : 'Employees'}
                                            </Text>
                                        </View>
                                        <View style={[styles.statBadge, { backgroundColor: colors.background }]}>
                                            <Ionicons name="navigate" size={16} color={colors.textSecondary} />
                                            <Text style={[styles.statText, { color: colors.textSecondary }]}>{branch.radius_meters}m radius</Text>
                                        </View>
                                    </View>

                                    {/* Employees List Preview */}
                                    {employees.length > 0 && (
                                        <View style={[styles.employeesPreview, { borderTopColor: colors.border }]}>
                                            <Text style={[styles.employeesPreviewTitle, { color: colors.textSecondary }]}>Assigned Employees:</Text>
                                            {employees.slice(0, 3).map((employee, index) => (
                                                <View key={employee.id || index} style={styles.employeePreviewItem}>
                                                    <View style={[styles.employeeAvatar, { backgroundColor: colors.primaryBackground }]}>
                                                        <Text style={[styles.employeeAvatarText, { color: colors.primary }]}>
                                                            {employee.name?.charAt(0).toUpperCase() || 'U'}
                                                        </Text>
                                                    </View>
                                                    <View style={styles.employeePreviewInfo}>
                                                        <Text style={[styles.employeePreviewName, { color: colors.text }]}>{employee.name}</Text>
                                                        <Text style={[styles.employeePreviewRole, { color: colors.textSecondary }]}>{employee.role}</Text>
                                                    </View>
                                                </View>
                                            ))}
                                            {employees.length > 3 && (
                                                <Text style={[styles.moreEmployeesText, { color: colors.primary }]}>
                                                    +{employees.length - 3} more employees
                                                </Text>
                                            )}
                                        </View>
                                    )}
                                </TouchableOpacity>
                            );
                        })
                    )}
                </View>
            </ScrollView>
            <AlertComponent />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 10,
        color: '#666',
        fontSize: 16,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    errorText: {
        marginTop: 15,
        marginBottom: 20,
        color: '#ef4444',
        fontSize: 16,
        textAlign: 'center',
    },
    retryButton: {
        backgroundColor: '#008751',
        paddingHorizontal: 30,
        paddingVertical: 12,
        borderRadius: 8,
    },
    retryButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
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
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    createButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#10b981',
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
        marginRight: 12,
        shadowColor: '#10b981',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 3,
    },
    createButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '700',
        letterSpacing: 0.3,
    },
    refreshButton: {
        padding: 4,
    },
    scrollContent: {
        padding: 20,
    },
    summaryCard: {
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
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    summaryItem: {
        flex: 1,
        alignItems: 'center',
    },
    summaryValue: {
        fontSize: 32,
        fontWeight: 'bold',
        color: '#008751',
        marginTop: 8,
    },
    summaryLabel: {
        fontSize: 14,
        color: '#666',
        marginTop: 4,
    },
    summaryDivider: {
        width: 1,
        height: 60,
        backgroundColor: '#eee',
    },
    branchesSection: {
        marginBottom: 20,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 15,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#333',
    },
    createButtonInline: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#10b981',
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 8,
        shadowColor: '#10b981',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 3,
        elevation: 2,
    },
    createButtonInlineText: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '600',
    },
    branchCard: {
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
    branchHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    branchIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    branchInfo: {
        flex: 1,
    },
    branchName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#333',
        marginBottom: 4,
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    branchLocation: {
        fontSize: 14,
        color: '#666',
        marginLeft: 4,
    },
    employeeStats: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 12,
    },
    statBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#f5f5f5',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        gap: 6,
    },
    statText: {
        fontSize: 13,
        color: '#666',
        fontWeight: '500',
    },
    employeesPreview: {
        borderTopWidth: 1,
        borderTopColor: '#f0f0f0',
        paddingTop: 12,
        marginTop: 4,
    },
    employeesPreviewTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: '#666',
        marginBottom: 8,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    employeePreviewItem: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    employeeAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: '#e6f4ea',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 10,
    },
    employeeAvatarText: {
        fontSize: 14,
        fontWeight: 'bold',
        color: '#008751',
    },
    employeePreviewInfo: {
        flex: 1,
    },
    employeePreviewName: {
        fontSize: 14,
        fontWeight: '600',
        color: '#333',
    },
    employeePreviewRole: {
        fontSize: 12,
        color: '#666',
        marginTop: 2,
    },
    moreEmployeesText: {
        fontSize: 13,
        color: '#008751',
        fontWeight: '600',
        marginTop: 4,
        marginLeft: 42,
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
        fontSize: 18,
        fontWeight: '600',
        color: '#666',
        marginTop: 15,
    },
    emptyStateSubtext: {
        fontSize: 14,
        color: '#999',
        marginTop: 8,
        textAlign: 'center',
    },
    emptyStateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#10b981',
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 10,
        marginTop: 20,
    },
    emptyStateButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
    },
});
