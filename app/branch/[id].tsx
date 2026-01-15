import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { deleteBranch, getBranchDetails, setAuthToken, updateBranch } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Employee {
    id: string;
    name: string;
    email: string;
    role: string;
}

interface BranchData {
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

export default function BranchDetailsScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const { userRole } = useAuth();

    const [branch, setBranch] = useState<BranchData | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    // Edit Modal State
    const [editModalVisible, setEditModalVisible] = useState(false);
    const [editLoading, setEditLoading] = useState(false);
    const [editForm, setEditForm] = useState({
        name: '',
        address: '',
        location_city: '',
        gps_lat: '',
        gps_long: '',
        radius_meters: '',
    });

    const isAdmin = userRole && ['CEO', 'ME_QC'].includes(userRole);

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

            const token = await getToken();
            if (!token) {
                setError('You must be logged in to view branch details');
                setLoading(false);
                return;
            }

            setAuthToken(token);

            // Fetch branch details with increased limit to get all employees
            const response = await getBranchDetails(id as string, { limit: 100 });

            if (!response || !response.data) {
                throw new Error('Invalid response from server');
            }

            const { data } = response as any;
            // Backend returns { status: "success", data: { ...branch, employees: { data: [...] } } }
            let branchData = data.data || data;

            // Normalize employees data structure if needed
            if (branchData.employees && Array.isArray(branchData.employees)) {
                branchData.employees = {
                    data: branchData.employees,
                    count: branchData.employees.length,
                    total: branchData.employees.length,
                };
            }

            setBranch(branchData);

            // Pre-fill edit form
            setEditForm({
                name: branchData.name || '',
                address: branchData.address || '',
                location_city: branchData.location_city || '',
                gps_lat: branchData.gps_lat?.toString() || '',
                gps_long: branchData.gps_long?.toString() || '',
                radius_meters: branchData.radius_meters?.toString() || '',
            });

        } catch (err: any) {
            console.error('Error loading branch details:', err);
            setError(err?.response?.data?.message || err?.message || 'Failed to load branch details');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        loadBranchDetails();
    };

    const handleEdit = async () => {
        if (!editForm.name.trim()) {
            Alert.alert('Validation Error', 'Branch name is required');
            return;
        }

        try {
            setEditLoading(true);
            await updateBranch(id as string, {
                name: editForm.name,
                address: editForm.address,
                location_city: editForm.location_city,
                gps_lat: editForm.gps_lat,
                gps_long: editForm.gps_long,
                radius_meters: editForm.radius_meters ? parseInt(editForm.radius_meters) : undefined,
            });

            Alert.alert('Success', 'Branch updated successfully');
            setEditModalVisible(false);
            loadBranchDetails();
        } catch (err: any) {
            Alert.alert('Error', err?.response?.data?.message || 'Failed to update branch');
        } finally {
            setEditLoading(false);
        }
    };

    const handleDelete = async () => {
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
                            await deleteBranch(id as string);
                            Alert.alert('Success', 'Branch deleted successfully', [
                                { text: 'OK', onPress: () => router.back() }
                            ]);
                        } catch (err: any) {
                            let errorMessage = 'Failed to delete branch';
                            if (err?.response?.status === 500) {
                                const errorData = err?.response?.data;
                                if (errorData?.error?.includes('foreign key constraint')) {
                                    errorMessage = 'Cannot delete this branch because there are records linked to it.';
                                } else {
                                    errorMessage = errorData?.message || 'Server error while deleting branch.';
                                }
                            } else {
                                errorMessage = err?.response?.data?.message || err?.message;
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

    const getRoleColor = (role: string) => {
        switch (role) {
            case 'CEO': return '#dc2626';
            case 'ME_QC': return '#7c3aed';
            case 'ADMIN': return '#2563eb';
            case 'DEPARTMENT_HEAD':
            case 'HOD': return '#0891b2';
            default: return '#059669';
        }
    };

    if (loading && !refreshing) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <View style={[styles.header, { backgroundColor: colors.card }]}>
                    <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.background }]} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Branch Details</Text>
                    <View style={{ width: 36 }} />
                </View>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading branch details...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (error || !branch) {
        return (
            <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <View style={[styles.header, { backgroundColor: colors.card }]}>
                    <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.background }]} onPress={() => router.back()}>
                        <Ionicons name="arrow-back" size={20} color={colors.text} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text }]}>Branch Details</Text>
                    <View style={{ width: 36 }} />
                </View>
                <View style={styles.errorContainer}>
                    <Ionicons name="alert-circle" size={60} color={colors.error || '#ef4444'} />
                    <Text style={[styles.errorText, { color: colors.error || '#ef4444' }]}>{error || 'Branch not found'}</Text>
                    <TouchableOpacity style={[styles.retryButton, { backgroundColor: colors.primary }]} onPress={loadBranchDetails}>
                        <Text style={styles.retryButtonText}>Retry</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    const employeesList = branch.employees?.data || [];
    const employeeCount = branch.employees?.total || branch.employees?.count || employeesList.length;

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            {/* Header */}
            <View style={[styles.header, { backgroundColor: colors.card }]}>
                <TouchableOpacity style={[styles.backButton, { backgroundColor: colors.background }]} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={20} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Branch Details</Text>
                <View style={styles.headerActions}>
                    {isAdmin && (
                        <>
                            <TouchableOpacity style={[styles.actionIcon, { backgroundColor: colors.primary + '15' }]} onPress={() => setEditModalVisible(true)}>
                                <Ionicons name="pencil" size={18} color={colors.primary} />
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.actionIcon, { backgroundColor: '#fee2e2' }]} onPress={handleDelete} disabled={deleting}>
                                {deleting ? <ActivityIndicator size="small" color="#ef4444" /> : <Ionicons name="trash-outline" size={18} color="#ef4444" />}
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} colors={[colors.primary]} tintColor={colors.primary} />}
                showsVerticalScrollIndicator={false}
            >
                {/* Main Info Card */}
                <View style={[styles.mainCard, { backgroundColor: colors.card }]}>
                    <View style={[styles.branchIconLarge, { backgroundColor: colors.primary + '15' }]}>
                        <Ionicons name="business" size={40} color={colors.primary} />
                    </View>
                    <Text style={[styles.branchName, { color: colors.text }]}>{branch.name}</Text>
                    <View style={styles.locationRow}>
                        <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
                        <Text style={[styles.locationText, { color: colors.textSecondary }]}>
                            {branch.address}, {branch.location_city}
                        </Text>
                    </View>
                </View>

                {/* Stats Grid */}
                <View style={styles.statsGrid}>
                    <View style={[styles.statCard, { backgroundColor: colors.card }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#10b981' + '15' }]}>
                            <Ionicons name="people" size={22} color="#10b981" />
                        </View>
                        <Text style={[styles.statValue, { color: colors.text }]}>{employeeCount}</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Employees</Text>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: colors.card }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#3b82f6' + '15' }]}>
                            <Ionicons name="navigate" size={22} color="#3b82f6" />
                        </View>
                        <Text style={[styles.statValue, { color: colors.text }]}>{branch.radius_meters}m</Text>
                        <Text style={[styles.statLabel, { color: colors.textSecondary }]}>GPS Radius</Text>
                    </View>
                </View>

                {/* GPS Coordinates Card */}
                <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
                    <View style={styles.sectionHeader}>
                        <MaterialCommunityIcons name="map-marker-radius" size={20} color={colors.primary} />
                        <Text style={[styles.sectionTitle, { color: colors.text }]}>GPS Coordinates</Text>
                    </View>
                    <View style={styles.coordRow}>
                        <View style={styles.coordItem}>
                            <Text style={[styles.coordLabel, { color: colors.textSecondary }]}>Latitude</Text>
                            <Text style={[styles.coordValue, { color: colors.text }]}>{branch.gps_lat || 'N/A'}</Text>
                        </View>
                        <View style={[styles.coordDivider, { backgroundColor: colors.border }]} />
                        <View style={styles.coordItem}>
                            <Text style={[styles.coordLabel, { color: colors.textSecondary }]}>Longitude</Text>
                            <Text style={[styles.coordValue, { color: colors.text }]}>{branch.gps_long || 'N/A'}</Text>
                        </View>
                    </View>
                </View>

                {/* Employees Section */}
                <View style={styles.section}>
                    <View style={styles.sectionHeaderRow}>
                        <Text style={[styles.sectionTitleLarge, { color: colors.text }]}>Employees</Text>
                        <View style={[styles.countBadge, { backgroundColor: colors.primary + '15' }]}>
                            <Text style={[styles.countText, { color: colors.primary }]}>{employeeCount}</Text>
                        </View>
                    </View>

                    {employeesList.length > 0 ? (
                        employeesList.map((emp, index) => (
                            <TouchableOpacity
                                key={emp.id || index}
                                style={[styles.employeeCard, { backgroundColor: colors.card }]}
                                onPress={() => {
                                    if (emp.id) {
                                        router.push({
                                            pathname: `/employee/${emp.id}` as any,
                                            params: { employeeData: JSON.stringify(emp) }
                                        });
                                    }
                                }}
                            >
                                <View style={[styles.employeeAvatar, { backgroundColor: colors.primary + '15' }]}>
                                    <Text style={[styles.employeeAvatarText, { color: colors.primary }]}>
                                        {emp.name?.charAt(0).toUpperCase() || 'U'}
                                    </Text>
                                </View>
                                <View style={styles.employeeInfo}>
                                    <Text style={[styles.employeeName, { color: colors.text }]}>{emp.name}</Text>
                                    <View style={[styles.roleBadge, { backgroundColor: getRoleColor(emp.role) + '20' }]}>
                                        <Text style={[styles.roleText, { color: getRoleColor(emp.role) }]}>{emp.role}</Text>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
                            </TouchableOpacity>
                        ))
                    ) : (
                        <View style={[styles.emptyContainer, { borderColor: colors.border }]}>
                            <Ionicons name="people-outline" size={48} color={colors.textSecondary + '50'} />
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No employees assigned yet</Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            {/* Edit Modal */}
            <Modal visible={editModalVisible} animationType="slide" transparent>
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                        <View style={styles.modalHeader}>
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Branch</Text>
                            <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                                <Ionicons name="close" size={24} color={colors.text} />
                            </TouchableOpacity>
                        </View>

                        <ScrollView showsVerticalScrollIndicator={false}>
                            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Branch Name *</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                value={editForm.name}
                                onChangeText={(text) => setEditForm({ ...editForm, name: text })}
                                placeholder="Branch Name"
                                placeholderTextColor={colors.textSecondary}
                            />

                            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Address</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                value={editForm.address}
                                onChangeText={(text) => setEditForm({ ...editForm, address: text })}
                                placeholder="Address"
                                placeholderTextColor={colors.textSecondary}
                            />

                            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>City</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                value={editForm.location_city}
                                onChangeText={(text) => setEditForm({ ...editForm, location_city: text })}
                                placeholder="City"
                                placeholderTextColor={colors.textSecondary}
                            />

                            <View style={styles.rowInputs}>
                                <View style={{ flex: 1, marginRight: 8 }}>
                                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Latitude</Text>
                                    <TextInput
                                        style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                        value={editForm.gps_lat}
                                        onChangeText={(text) => setEditForm({ ...editForm, gps_lat: text })}
                                        placeholder="Latitude"
                                        placeholderTextColor={colors.textSecondary}
                                        keyboardType="numeric"
                                    />
                                </View>
                                <View style={{ flex: 1, marginLeft: 8 }}>
                                    <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Longitude</Text>
                                    <TextInput
                                        style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                        value={editForm.gps_long}
                                        onChangeText={(text) => setEditForm({ ...editForm, gps_long: text })}
                                        placeholder="Longitude"
                                        placeholderTextColor={colors.textSecondary}
                                        keyboardType="numeric"
                                    />
                                </View>
                            </View>

                            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Radius (meters)</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.border }]}
                                value={editForm.radius_meters}
                                onChangeText={(text) => setEditForm({ ...editForm, radius_meters: text })}
                                placeholder="e.g., 100"
                                placeholderTextColor={colors.textSecondary}
                                keyboardType="numeric"
                            />

                            <TouchableOpacity
                                style={[styles.saveButton, { backgroundColor: colors.primary }]}
                                onPress={handleEdit}
                                disabled={editLoading}
                            >
                                {editLoading ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.saveButtonText}>Save Changes</Text>
                                )}
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
    },
    backButton: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    headerActions: {
        flexDirection: 'row',
        gap: 8,
    },
    actionIcon: {
        width: 36,
        height: 36,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        padding: 20,
        paddingBottom: 40,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 14,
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
        fontSize: 16,
        textAlign: 'center',
    },
    retryButton: {
        paddingHorizontal: 30,
        paddingVertical: 12,
        borderRadius: 12,
    },
    retryButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    mainCard: {
        borderRadius: 20,
        padding: 24,
        alignItems: 'center',
        marginBottom: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    branchIconLarge: {
        width: 80,
        height: 80,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    branchName: {
        fontSize: 24,
        fontWeight: '800',
        marginBottom: 8,
        textAlign: 'center',
    },
    locationRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    locationText: {
        fontSize: 14,
        textAlign: 'center',
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 16,
    },
    statCard: {
        flex: 1,
        borderRadius: 20,
        padding: 16,
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    statIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    statValue: {
        fontSize: 22,
        fontWeight: '800',
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 12,
        fontWeight: '500',
    },
    sectionCard: {
        borderRadius: 20,
        padding: 20,
        marginBottom: 16,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
    },
    coordRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    coordItem: {
        flex: 1,
        alignItems: 'center',
    },
    coordLabel: {
        fontSize: 12,
        marginBottom: 4,
    },
    coordValue: {
        fontSize: 15,
        fontWeight: '700',
        fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    },
    coordDivider: {
        width: 1,
        height: 40,
    },
    section: {
        marginBottom: 24,
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    sectionTitleLarge: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    countBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 12,
    },
    countText: {
        fontSize: 12,
        fontWeight: 'bold',
    },
    employeeCard: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 16,
        padding: 14,
        marginBottom: 10,
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.03,
        shadowRadius: 4,
    },
    employeeAvatar: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    employeeAvatarText: {
        fontSize: 18,
        fontWeight: '700',
    },
    employeeInfo: {
        flex: 1,
    },
    employeeName: {
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 4,
    },
    roleBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
    },
    roleText: {
        fontSize: 11,
        fontWeight: '600',
    },
    emptyContainer: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 40,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderRadius: 20,
    },
    emptyText: {
        marginTop: 12,
        fontSize: 14,
        fontWeight: '500',
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        justifyContent: 'flex-end',
    },
    modalContent: {
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        maxHeight: '85%',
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
    },
    inputLabel: {
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 6,
        marginTop: 12,
    },
    input: {
        borderWidth: 1,
        borderRadius: 12,
        padding: 14,
        fontSize: 15,
    },
    rowInputs: {
        flexDirection: 'row',
    },
    saveButton: {
        marginTop: 24,
        padding: 16,
        borderRadius: 14,
        alignItems: 'center',
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
});
