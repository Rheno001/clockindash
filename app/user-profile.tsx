import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useTheme } from '@/contexts/ThemeContext';
import { getCurrentUser, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface UserProfile {
    id: string;
    name: string;
    email: string;
    phone?: string;
    role: string;
    branch?: {
        id: string;
        name: string;
    };
    createdAt: string;
}

export default function UserProfileScreen() {
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const [user, setUser] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);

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
        fetchUserProfile();
    }, []);

    const fetchUserProfile = async () => {
        try {
            setLoading(true);
            // Use session token instead of hardcoded token
            const token = await getToken();
            if (token) setAuthToken(token);

            const { data } = await getCurrentUser();

            if (!data) {
                throw new Error('User profile not found.');
            }

            setUser(data as UserProfile);
        } catch (error: any) {
            console.error('Failed to fetch user profile:', error);
            const errorMessage = error?.response?.data?.message || 'Could not load user profile. Please try again.';
            triggerAlert('Error', errorMessage, 'error', [
                { text: 'OK', onPress: () => router.back() }
            ]);
        } finally {
            setLoading(false);
            // Clear the token after use to avoid interfering with other parts of the app
            setAuthToken(null);
        }
    };

    const renderInfoRow = (icon: any, label: string, value?: string) => (
        <View style={styles.infoRow}>
            <MaterialCommunityIcons name={icon} size={22} color="#008751" style={styles.infoIcon} />
            <View>
                <Text style={styles.infoLabel}>{label}</Text>
                <Text style={styles.infoValue}>{value || 'Not available'}</Text>
            </View>
        </View>
    );

    if (loading) {
        return (
            <SafeAreaView style={[styles.centerContainer, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
                <StatusBar
                    barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                    backgroundColor="transparent"
                    translucent={true}
                />
                <ActivityIndicator size="large" color="#008751" />
                <Text style={styles.loadingText}>Fetching Profile...</Text>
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
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>User Profile</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent}>
                {user && (
                    <View style={[styles.profileCard, { backgroundColor: colors.card }]}>
                        <View style={[styles.avatarContainer, { borderBottomColor: colors.border }]}>
                            <View style={styles.avatar}>
                                <Text style={styles.avatarText}>{user.name.charAt(0).toUpperCase()}</Text>
                            </View>
                            <Text style={[styles.userName, { color: colors.text }]}>{user.name}</Text>
                            <Text style={[styles.userEmail, { color: colors.textSecondary }]}>{user.email}</Text>
                        </View>

                        <View style={styles.infoSection}>
                            {renderInfoRow('account-circle-outline', 'Role', user.role)}
                            {renderInfoRow('domain', 'Branch', user.branch?.name)}
                            {renderInfoRow('phone-outline', 'Phone', user.phone)}
                            {renderInfoRow('identifier', 'User ID', user.id)}
                            {renderInfoRow('calendar-clock', 'Member Since', new Date(user.createdAt).toLocaleDateString())}
                        </View>
                    </View>
                )}
            </ScrollView>
            <AlertComponent />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f4f6f8',
    },
    centerContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#f4f6f8',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 16,
        color: '#666',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
    },
    backButton: {
        padding: 8,
        marginLeft: -8,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1f2937',
    },
    scrollContent: {
        padding: 20,
    },
    profileCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    avatarContainer: {
        alignItems: 'center',
        marginBottom: 24,
        paddingBottom: 24,
        borderBottomWidth: 1,
        borderBottomColor: '#f3f4f6',
    },
    avatar: {
        width: 90,
        height: 90,
        borderRadius: 45,
        backgroundColor: '#008751',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    avatarText: {
        color: '#fff',
        fontSize: 40,
        fontWeight: 'bold',
    },
    userName: {
        fontSize: 22,
        fontWeight: 'bold',
        color: '#1f2937',
    },
    userEmail: {
        fontSize: 14,
        color: '#6b7280',
        marginTop: 4,
    },
    infoSection: {
        gap: 20,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    infoIcon: {
        marginRight: 16,
    },
    infoLabel: {
        fontSize: 12,
        color: '#9ca3af',
        textTransform: 'uppercase',
    },
    infoValue: {
        fontSize: 15,
        color: '#374151',
        fontWeight: '500',
        marginTop: 2,
    },
});
