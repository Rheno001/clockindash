import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getMonthlyAppraisals } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ManageAppraisalsScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const userId = params.userId as string | undefined;
    const userName = params.userName as string | undefined;

    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();
    const [loading, setLoading] = useState(false);
    const [logs, setLogs] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

    // Custom Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState<AlertType>("info");

    const showAlert = (title: string, message: string, type: AlertType = "info") => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertType(type);
        setAlertVisible(true);
    };

    useEffect(() => {
        fetchReports();
    }, [selectedMonth, selectedYear]);

    const fetchReports = async () => {
        try {
            setLoading(true);
            const response = await getMonthlyAppraisals({
                userId: userId,
                month: selectedMonth,
                year: selectedYear
            }) as any;

            const resData = response.data?.data || response.data;
            if (resData) {
                setLogs(resData.logs || []);
                setSummary({
                    user: resData.user,
                    totalLogs: resData.totalLogs
                });
            }
        } catch (error: any) {
            console.error("Failed to fetch reports:", error);
            const msg = error?.response?.data?.message || "Failed to load reports.";
            showAlert("Error", msg, "error");
        } finally {
            setLoading(false);
        }
    };

    const months = [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    ];

    const renderLogItem = ({ item }: { item: any }) => (
        <View style={[styles.logCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.logHeader}>
                <View style={[styles.dateBadge, { backgroundColor: colors.primary + '15' }]}>
                    <Text style={[styles.dateText, { color: colors.primary }]}>{item.date}</Text>
                </View>
            </View>

            <View style={styles.logContent}>
                <Text style={[styles.contentLabel, { color: colors.primary }]}>ACHIEVEMENTS</Text>
                <Text style={[styles.contentText, { color: colors.text }]}>{item.achievements}</Text>

                <View style={styles.divider} />

                <Text style={[styles.contentLabel, { color: '#dc2626' }]}>CHALLENGES</Text>
                <Text style={[styles.contentText, { color: colors.text }]}>{item.challenges}</Text>
            </View>
        </View>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar barStyle={actualTheme === 'dark' ? 'light-content' : 'dark-content'} />

            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                    {userName ? `${userName}'s Reports` : 'Monthly Reports'}
                </Text>
                <TouchableOpacity onPress={fetchReports} style={styles.backButton}>
                    <Ionicons name="refresh" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            <View style={styles.filterSection}>
                <FlatList
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    data={months}
                    keyExtractor={(item) => item}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 12 }}
                    renderItem={({ item, index }) => (
                        <TouchableOpacity
                            onPress={() => setSelectedMonth(index + 1)}
                            style={[
                                styles.monthTab,
                                {
                                    backgroundColor: selectedMonth === index + 1 ? colors.primary : colors.card,
                                    borderColor: colors.border
                                }
                            ]}
                        >
                            <Text style={[
                                styles.monthTabText,
                                { color: selectedMonth === index + 1 ? '#fff' : colors.text }
                            ]}>
                                {item}
                            </Text>
                        </TouchableOpacity>
                    )}
                />
            </View>

            {loading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Fetching reports...</Text>
                </View>
            ) : (
                <FlatList
                    data={logs}
                    keyExtractor={(item, index) => index.toString()}
                    renderItem={renderLogItem}
                    contentContainerStyle={styles.listContent}
                    ListHeaderComponent={() => (
                        <View style={[styles.summaryHeader, { backgroundColor: colors.primary + '05' }]}>
                            <View style={styles.summaryInfo}>
                                <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>MONTHLY OVERVIEW</Text>
                                <Text style={[styles.summaryTitle, { color: colors.text }]}>
                                    {months[selectedMonth - 1]} {selectedYear}
                                </Text>
                            </View>
                            <View style={[styles.summaryBadge, { backgroundColor: colors.primary }]}>
                                <Text style={styles.summaryBadgeText}>{summary?.totalLogs || 0} Logs</Text>
                            </View>
                        </View>
                    )}
                    ListEmptyComponent={() => (
                        <View style={styles.emptyState}>
                            <Ionicons name="document-text-outline" size={64} color={colors.border} />
                            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No logs found for this month.</Text>
                        </View>
                    )}
                />
            )}

            <CustomAlert
                visible={alertVisible}
                title={alertTitle}
                message={alertMessage}
                type={alertType}
                onClose={() => setAlertVisible(false)}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
    },
    filterSection: {
        borderBottomWidth: 1,
        borderBottomColor: '#f3f4f6',
    },
    monthTab: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 8,
        borderWidth: 1,
    },
    monthTabText: {
        fontSize: 14,
        fontWeight: '600',
    },
    listContent: {
        padding: 16,
    },
    summaryHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderRadius: 16,
        marginBottom: 20,
    },
    summaryLabel: {
        fontSize: 11,
        fontWeight: '700',
        letterSpacing: 1,
    },
    summaryTitle: {
        fontSize: 20,
        fontWeight: '700',
        marginTop: 4,
    },
    summaryBadge: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    summaryBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '700',
    },
    logCard: {
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
        borderWidth: 1,
    },
    logHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    dateBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 6,
    },
    dateText: {
        fontSize: 12,
        fontWeight: '700',
    },
    logContent: {
    },
    contentLabel: {
        fontSize: 10,
        fontWeight: '800',
        letterSpacing: 0.5,
        marginBottom: 6,
    },
    contentText: {
        fontSize: 14,
        lineHeight: 20,
        marginBottom: 12,
    },
    divider: {
        height: 1,
        backgroundColor: '#f3f4f6',
        marginVertical: 12,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 15,
    },
    emptyState: {
        padding: 60,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyText: {
        marginTop: 16,
        fontSize: 16,
        textAlign: 'center',
    }
});
