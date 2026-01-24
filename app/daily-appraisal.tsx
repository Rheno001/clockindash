import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useTheme } from '@/contexts/ThemeContext';
import { getMonthlyAppraisals, submitDailyLog } from '@/services/api';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function DailyAppraisalScreen() {
    const router = useRouter();
    const { colors, actualTheme } = useTheme();
    const [achievements, setAchievements] = useState('');
    const [challenges, setChallenges] = useState('');
    const [loading, setLoading] = useState(false);
    const [fetchingToday, setFetchingToday] = useState(true);

    // Custom Alert State
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [alertType, setAlertType] = useState<AlertType>("info");
    const [onAlertConfirm, setOnAlertConfirm] = useState<(() => void) | undefined>(undefined);

    const showAlert = (title: string, message: string, type: AlertType = "info", onConfirm?: () => void) => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertType(type);
        setOnAlertConfirm(() => onConfirm);
        setAlertVisible(true);
    };

    React.useEffect(() => {
        fetchTodayLog();
    }, []);

    const fetchTodayLog = async () => {
        try {
            setFetchingToday(true);
            const today = new Date();
            const response = await getMonthlyAppraisals({
                month: today.getMonth() + 1,
                year: today.getFullYear()
            }) as any;

            const resData = response.data?.data || response.data;
            if (resData && resData.logs) {
                const todayStr = today.toISOString().split('T')[0];
                const todayLog = resData.logs.find((l: any) => l.date === todayStr);
                if (todayLog) {
                    setAchievements(todayLog.achievements || '');
                    setChallenges(todayLog.challenges || '');
                }
            }
        } catch (error) {
            console.error("Error fetching today's log:", error);
        } finally {
            setFetchingToday(false);
        }
    };

    const handleSubmit = async () => {
        if (!achievements.trim() || !challenges.trim()) {
            showAlert("Required Info", "Please fill in both achievements and challenges.", "warning");
            return;
        }

        try {
            setLoading(true);
            const payload = {
                achievements: achievements.trim(),
                challenges: challenges.trim(),
                date: new Date().toISOString().split('T')[0]
            };

            await submitDailyLog(payload);

            showAlert(
                "Success",
                "Your daily log has been submitted successfully.",
                "success",
                () => router.back()
            );
        } catch (error: any) {
            console.error("Failed to submit daily log:", error);
            const msg = error?.response?.data?.message || "Failed to submit log. Please try again.";
            showAlert("Error", msg, "error");
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar barStyle={actualTheme === 'dark' ? 'light-content' : 'dark-content'} />

            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>Daily Appraisal</Text>
                <View style={{ width: 40 }} />
            </View>

            {fetchingToday ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            ) : (
                <KeyboardAvoidingView
                    behavior={Platform.OS === "ios" ? "padding" : "height"}
                    style={{ flex: 1 }}
                >
                    <ScrollView contentContainerStyle={styles.scrollContent}>
                        <View style={styles.infoCard}>
                            <Ionicons name="information-circle" size={24} color={colors.primary} />
                            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                                Use this form to record your daily achievements and any challenges you faced today. This helps track your progress and provides visibility to your manager.
                            </Text>
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, { color: colors.text }]}>Achievements</Text>
                            <Text style={[styles.subLabel, { color: colors.textSecondary }]}>What did you accomplish today?</Text>
                            <TextInput
                                style={[
                                    styles.textArea,
                                    {
                                        backgroundColor: colors.card,
                                        color: colors.text,
                                        borderColor: colors.border
                                    }
                                ]}
                                placeholder="e.g. Completed the dashboard UI, Fixed 3 bugs in the auth flow..."
                                placeholderTextColor={colors.textSecondary + '70'}
                                multiline
                                numberOfLines={6}
                                textAlignVertical="top"
                                value={achievements}
                                onChangeText={setAchievements}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.label, { color: colors.text }]}>Challenges</Text>
                            <Text style={[styles.subLabel, { color: colors.textSecondary }]}>Any blockers or difficulties?</Text>
                            <TextInput
                                style={[
                                    styles.textArea,
                                    {
                                        backgroundColor: colors.card,
                                        color: colors.text,
                                        borderColor: colors.border
                                    }
                                ]}
                                placeholder="e.g. Slow API response times, Difficulty understanding the legacy CSS..."
                                placeholderTextColor={colors.textSecondary + '70'}
                                multiline
                                numberOfLines={4}
                                textAlignVertical="top"
                                value={challenges}
                                onChangeText={setChallenges}
                            />
                        </View>

                        <TouchableOpacity
                            style={[styles.submitButton, { backgroundColor: colors.primary }]}
                            onPress={handleSubmit}
                            disabled={loading}
                        >
                            {loading ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <>
                                    <Text style={styles.submitButtonText}>Submit Today's Log</Text>
                                    <Ionicons name="send" size={18} color="#fff" style={{ marginLeft: 8 }} />
                                </>
                            )}
                        </TouchableOpacity>
                    </ScrollView>
                </KeyboardAvoidingView>
            )}

            <CustomAlert
                visible={alertVisible}
                title={alertTitle}
                message={alertMessage}
                type={alertType}
                onClose={() => setAlertVisible(false)}
                onConfirm={() => {
                    setAlertVisible(false);
                    if (onAlertConfirm) onAlertConfirm();
                }}
            />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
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
    scrollContent: {
        padding: 20,
    },
    infoCard: {
        flexDirection: 'row',
        padding: 16,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 135, 81, 0.1)',
        marginBottom: 24,
        alignItems: 'flex-start',
    },
    infoText: {
        flex: 1,
        marginLeft: 12,
        fontSize: 14,
        lineHeight: 20,
    },
    inputGroup: {
        marginBottom: 24,
    },
    label: {
        fontSize: 16,
        fontWeight: '700',
        marginBottom: 4,
    },
    subLabel: {
        fontSize: 13,
        marginBottom: 10,
    },
    textArea: {
        borderRadius: 12,
        padding: 16,
        fontSize: 15,
        borderWidth: 1,
        minHeight: 120,
    },
    submitButton: {
        borderRadius: 12,
        height: 56,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 40,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
    },
    submitButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '700',
    },
});
