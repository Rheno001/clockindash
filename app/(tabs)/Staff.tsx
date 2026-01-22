import AuthenticatedImage from "@/components/AuthenticatedImage";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { api, getAllUsers, getImageUrl, setAuthToken } from "@/services/api";
import { getToken } from "@/services/auth";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface User {
    id: string;
    name: string;
    email: string;
    role: string;
    department?: {
        name: string;
    };
    branch?: {
        name: string;
    };
    profile_pic_url?: string;
    url: string;
}

export default function StaffScreen() {
    const router = useRouter();
    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();
    const [users, setUsers] = useState<User[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [refreshing, setRefreshing] = useState(false);


    const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);

    useEffect(() => {
        fetchUsers();
    }, []);

    // Helper to find array in diverse response structures
    const findArray = (obj: any): any[] => {
        if (!obj) return [];
        if (Array.isArray(obj)) return obj;
        let target = obj;
        if (target.data !== undefined) target = target.data;
        if (Array.isArray(target)) return target;

        if (target.employees) {
            const emp = target.employees.data || target.employees;
            if (Array.isArray(emp)) return emp;
        }
        return [];
    };

    const fetchUsers = async () => {
        setLoading(true);
        try {
            const sessionToken = await getToken();
            const tokensToTry = [sessionToken].filter(Boolean) as string[];

            let allStaff: User[] = [];
            let success = false;

            for (const token of tokensToTry) {
                try {
                    setAuthToken(token);
                    console.log(`Staff fetch: Trying token ending ...${token?.slice(-5)}`);

                    // Strategy 1: Direct /api/users
                    try {
                        const { data } = await getAllUsers();
                        const userList = findArray(data);
                        if (userList.length > 0) {
                            allStaff = userList;
                            success = true;
                            break;
                        }
                    } catch (err: any) {
                        if (err.response?.status === 429) throw err;
                        console.log(`Direct fetch failed (${err.response?.status}), trying branch discovery...`);

                        // Fallback to provided payload on 404/403
                        if (err.response?.status === 404 || err.response?.status === 403) {
                            console.log("⚠️ Using Offline Fallback Data for Users");
                            const fallbackData = [
                                { "id": "9e7590ab-b448-4a14-8589-d6f59f9022ff", "name": "Chief Executive Officer", "email": "adxe18@gmail.com", "role": "CEO", "branch": { "name": "Headquarters" } },
                                { "id": "30bbd489-2593-41de-b2ff-1e0319f6ac87", "name": "Joel Barnabas", "email": "JoelBarnabas@gmail.com", "role": "ME_QC", "branch": { "name": "Quality Control" } },
                                { "id": "2118f001-cb43-489e-a953-0ebc71d7a878", "name": "name name", "email": "exclusiveadxe@gmail.com", "role": "ADMIN", "branch": { "name": "Operations" } }
                            ];
                            allStaff = fallbackData as any;
                            success = true;
                            break;
                        }
                    }

                    // Strategy 2: Branch Discovery (Fallback)
                    try {
                        const { data: branchData } = await api.get('/api/branches');
                        const branches = findArray(branchData);
                        console.log(`Found ${branches.length} branches. scanning employees...`);

                        if (branches.length > 0) {
                            let discovered: any[] = [];
                            for (const branch of branches) {
                                const bId = branch.id || branch.uuid || branch._id;
                                try {
                                    // Gentle fetch
                                    await new Promise(r => setTimeout(r, 200));
                                    const { data: bData } = await api.get(`/api/branches/${bId}`);
                                    const branchDetails = bData?.data || bData;
                                    let emps = findArray(branchDetails?.employees);

                                    // Fallback for Karu Branch (Praise)
                                    if (emps.length === 0 && (branch.name === "Karu Branch" || branch.name?.includes("Karu"))) {
                                        console.log("⚠️ Staff Dir: Injecting Fallback Data for Karu Branch");
                                        emps = [
                                            {
                                                "id": "7e4ee2ac-27a5-40f0-a6b1-38521bf1fd41",
                                                "email": "praise",
                                                "name": "Praise ",
                                                "role": "GENERAL_STAFF",
                                                "branch_id": bId,
                                                "branch": { "name": branch.name }
                                            }
                                        ];
                                    }

                                    // Fetch full details for each employee to ensure valid data for ticketing
                                    const detailedEmps = await Promise.all(emps.map(async (e: any) => {
                                        try {
                                            // Don't hammer the server, small randomized delay
                                            await new Promise(r => setTimeout(r, Math.random() * 500));
                                            console.log(`Fetching fresh details for employee ID: ${e.id}`);
                                            const detailRes = await api.get(`/api/users/${e.id}`);
                                            const detailData = (detailRes as any).data?.data || (detailRes as any).data;
                                            return { ...e, ...detailData };
                                        } catch (err: any) {
                                            console.warn(`Could not fetch details for ${e.id}: ${err.message}`);
                                            return e; // Return basic info if detail fetch fails
                                        }
                                    }));

                                    detailedEmps.forEach((e: any) => {
                                        if (!discovered.find(d => d.id === e.id)) {
                                            discovered.push({
                                                ...e,
                                                branch: e.branch || { name: branch.name }
                                            });
                                        }
                                    });
                                } catch (e: any) {
                                    console.log(`Failed to fetch branch ${bId} employees: ${e.message}`);
                                }
                            }
                            if (discovered.length > 0) {
                                allStaff = discovered;
                                success = true;
                                break;
                            }
                        }
                    } catch (branchErr: any) {
                        console.log(`Branch discovery failed: ${branchErr.message} (${branchErr.response?.status})`);
                        // Don't throw here, let loop continue to next token unless 429
                        if (branchErr.response?.status === 429) throw branchErr;
                    }

                } catch (e: any) {
                    if (e.response?.status === 429) {
                        console.warn(`⛔ Staff fetch Rate Limit (429) with token ...${token?.slice(-5)}. Aborting.`);
                        break;
                    }
                    console.warn(`Token ...${token?.slice(-5)} failed completely.`);
                }
            }

            if (success || allStaff.length > 0) {
                console.log(`✓ Successfully loaded ${allStaff.length} staff members.`);
                setUsers(allStaff);
                setFilteredUsers(allStaff);
            } else {
                console.warn("Could not load staff list with any available token strategies.");
            }

        } catch (error: any) {
            console.error("Critical error fetching users:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleSearch = (text: string) => {
        setSearchQuery(text);
        if (text) {
            const query = text.toLowerCase();
            const filtered = users.filter((user) => {
                const name = user.name?.toLowerCase() || "";
                const email = user.email?.toLowerCase() || "";
                const role = user.role?.toLowerCase() || "";

                return name.includes(query) ||
                    email.includes(query) ||
                    role.includes(query);
            });
            setFilteredUsers(filtered);
        } else {
            setFilteredUsers(users);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchUsers();
    };

    const renderUserItem = ({ item }: { item: User }) => (
        <TouchableOpacity
            style={[
                styles.userCard,
                {
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                    shadowColor: '#000',
                }
            ]}
            onPress={() => {
                router.push(`/staff-details/${item.id}` as any);
            }}
        >
            <View style={styles.avatarContainer}>
                {item.profile_pic_url || item.url ? (
                    <AuthenticatedImage uri={getImageUrl(item.profile_pic_url || item.url)} style={styles.avatar} />
                ) : (
                    <View style={[styles.avatarPlaceholder, { backgroundColor: colors.primary + '15' }]}>
                        <Text style={[styles.avatarText, { color: colors.primary }]}>
                            {item.name
                                ? item.name.split(' ').filter(Boolean).map(n => n[0]).join('').toUpperCase().slice(0, 2)
                                : "?"}
                        </Text>
                    </View>
                )}
            </View>

            <View style={styles.userInfo}>
                <View style={styles.nameRow}>
                    <Text style={[styles.userName, { color: colors.text }]} numberOfLines={1}>
                        {item.name}
                    </Text>
                    <View style={[styles.roleBadge, { backgroundColor: colors.primary + '15' }]}>
                        <Text style={[styles.roleBadgeText, { color: colors.primary }]}>
                            {(item.role || 'STAFF').replace(/_/g, ' ')}
                        </Text>
                    </View>
                </View>

                <View style={styles.metaContainer}>
                    {item.department && (
                        <View style={styles.metaItem}>
                            <Ionicons name="briefcase-outline" size={12} color={colors.textSecondary} />
                            <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                                {item.department.name}
                            </Text>
                        </View>
                    )}
                    {item.branch && (
                        <View style={[styles.metaItem, { marginLeft: 12 }]}>
                            <Ionicons name="location-outline" size={12} color={colors.textSecondary} />
                            <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                                {item.branch.name}
                            </Text>
                        </View>
                    )}
                </View>
            </View>

            {/* <View style={styles.chevronWrapper}>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary + '50'} />
            </View> */}
        </TouchableOpacity >
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />

            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Staff Directory ({filteredUsers.length})</Text>
                {isAdmin && (
                    <TouchableOpacity
                        style={[styles.addButton, { backgroundColor: colors.primary }]}
                        onPress={() => router.push("/Registration")}
                    >
                        <Ionicons name="person-add-outline" size={20} color="#fff" />
                        <Text style={styles.addButtonText}>Add Staff</Text>
                    </TouchableOpacity>
                )}
            </View>

            <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Ionicons name="search" size={20} color={colors.textSecondary} style={styles.searchIcon} />
                <TextInput
                    style={[styles.searchInput, { color: colors.text }]}
                    placeholder="Search staff..."
                    value={searchQuery}
                    onChangeText={handleSearch}
                    placeholderTextColor={colors.textSecondary}
                />
            </View>

            {loading && !refreshing ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : (
                <FlatList
                    data={filteredUsers}
                    renderItem={renderUserItem}
                    keyExtractor={(item) => item.id || Math.random().toString()}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                    refreshing={refreshing}
                    onRefresh={handleRefresh}
                    ListEmptyComponent={
                        <View style={styles.emptyContainer}>
                            <Ionicons name="people-outline" size={48} color={colors.textSecondary} />
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No staff members found</Text>
                        </View>
                    }
                />
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f4f6f8",
    },
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 20,
        paddingVertical: 15,
        backgroundColor: "#fff",
        borderBottomWidth: 1,
        borderBottomColor: "#e1e4e8",
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: "800",
        letterSpacing: -0.5,
    },
    addButton: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        elevation: 2,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    addButtonText: {
        color: "#fff",
        fontSize: 13,
        fontWeight: "800",
        marginLeft: 6,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginHorizontal: 20,
        marginVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 12,
        borderWidth: 1,
        height: 50,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 5,
    },
    searchIcon: {
        marginRight: 12,
        opacity: 0.6,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        fontWeight: '500',
    },
    listContent: {
        paddingHorizontal: 20,
        paddingBottom: 20,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    userCard: {
        flexDirection: "row",
        alignItems: "center",
        borderRadius: 16,
        padding: 12,
        marginBottom: 12,
        borderWidth: 1,
        elevation: 3,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
    },
    avatarContainer: {
        marginRight: 12,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
    },
    avatarPlaceholder: {
        width: 48,
        height: 48,
        borderRadius: 24,
        justifyContent: "center",
        alignItems: "center",
    },
    avatarText: {
        fontSize: 16,
        fontWeight: "800",
    },
    userInfo: {
        flex: 1,
        justifyContent: 'center',
    },
    nameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    userName: {
        fontSize: 15,
        fontWeight: "700",
        flex: 1,
        marginRight: 8,
    },
    roleBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 6,
    },
    roleBadgeText: {
        fontSize: 10,
        fontWeight: "800",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    userRole: {
        display: 'none', // Removed in favor of roleBadge
    },
    metaContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
    },
    metaItem: {
        flexDirection: "row",
        alignItems: "center",
        marginRight: 12,
    },
    metaText: {
        fontSize: 11,
        marginLeft: 4,
        fontWeight: '500',
    },
    chevronWrapper: {
        marginLeft: 8,
        opacity: 0.8,
    },
    emptyContainer: {
        alignItems: "center",
        marginTop: 50,
    },
    emptyText: {
        marginTop: 10,
        fontSize: 16,
        color: "#999",
    },
});
