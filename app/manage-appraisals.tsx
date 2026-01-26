import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { getAllUsers, getCurrentUser, getMonthlyAppraisals, getUserById, submitDailyLog } from '@/services/api';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import * as ExpoFileSystem from 'expo-file-system/legacy';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ExpoSharing from 'expo-sharing';
import React, { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Calendar } from 'react-native-calendars';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as XLSX from 'xlsx';

type ViewMode = 'SUBMIT' | 'HISTORY' | 'STAFF_LIST';

export default function ManageAppraisalsScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    // Ensure externalUserId is a string if it exists
    const externalUserId = Array.isArray(params.userId) ? params.userId[0] : params.userId;
    const externalUserName = Array.isArray(params.userName) ? params.userName[0] : params.userName;

    const { userRole } = useAuth();
    const { colors, actualTheme } = useTheme();

    const isManagement = userRole && ['ADMIN', 'CEO', 'DEPARTMENTAL_HEAD', 'ME_QC'].includes(userRole);

    // AI/UI State
    const [viewMode, setViewMode] = useState<ViewMode>(
        params.mode === 'submit' ? 'SUBMIT' :
            (externalUserId ? 'HISTORY' : (isManagement ? 'STAFF_LIST' : 'SUBMIT'))
    );
    const [loading, setLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [logs, setLogs] = useState<any[]>([]);
    const [staffList, setStaffList] = useState<any[]>([]);
    const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [userInfo, setUserInfo] = useState<{ name: string; department: string } | null>(null);

    // Form State
    const [achievements, setAchievements] = useState('');
    const [challenges, setChallenges] = useState('');
    const [logExists, setLogExists] = useState(false);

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

    const fetchMyHistory = async () => {
        try {
            setLoading(true);
            const month = currentMonth.getMonth() + 1;
            const year = currentMonth.getFullYear();

            const response = await getMonthlyAppraisals({
                userId: externalUserId,
                month: month,
                year: year
            }) as any;

            const resData = response.data?.data || response.data;
            if (resData) {
                setLogs(resData.logs || []);
            }
        } catch (error: any) {
            console.error("Failed to fetch my history:", error);
            showAlert("Error", "Failed to load appraisal history.", "error");
        } finally {
            setLoading(false);
        }
    };

    const fetchStaffList = async () => {
        try {
            setLoading(true);
            const month = currentMonth.getMonth() + 1;
            const year = currentMonth.getFullYear();

            // First, get all users from the system
            const usersResponse = await getAllUsers() as any;
            const allUsers = usersResponse.data?.data || usersResponse.data || [];

            // Then, fetch monthly appraisals for each user to get submission counts
            const staffWithSubmissions = await Promise.all(
                allUsers.map(async (user: any) => {
                    try {
                        const appraisalResponse = await getMonthlyAppraisals({
                            userId: user.id,
                            month: month,
                            year: year
                        }) as any;

                        const resData = appraisalResponse.data?.data || appraisalResponse.data;
                        const submissionCount = resData?.logs?.length || resData?.totalLogs || 0;

                        return {
                            userId: user.id,
                            id: user.id,
                            name: user.name,
                            email: user.email,
                            role: user.role,
                            submissionCount: submissionCount
                        };
                    } catch (error) {
                        // If fetching appraisals fails for a user, return them with 0 submissions
                        return {
                            userId: user.id,
                            id: user.id,
                            name: user.name,
                            email: user.email,
                            role: user.role,
                            submissionCount: 0
                        };
                    }
                })
            );

            setStaffList(staffWithSubmissions);
        } catch (error: any) {
            console.error("Failed to fetch staff list:", error);
            showAlert("Error", "Failed to load staff list.", "error");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (viewMode === 'HISTORY' || viewMode === 'SUBMIT') {
            fetchMyHistory();
        } else if (viewMode === 'STAFF_LIST') {
            fetchStaffList();
        }
    }, [currentMonth, viewMode]);

    useEffect(() => {
        const fetchUserInfo = async () => {
            try {
                let response;
                if (externalUserId) {
                    response = await getUserById(externalUserId);
                } else {
                    response = await getCurrentUser();
                }
                const data = response.data?.data || response.data;
                const name = data.name || externalUserName || 'Unknown';
                const department = data.department?.name || data.department || 'N/A';
                setUserInfo({ name, department });
            } catch (error) {
                console.error("Failed to fetch user info", error);
                setUserInfo({
                    name: externalUserName || 'User',
                    department: 'N/A'
                });
            }
        };

        fetchUserInfo();
    }, [externalUserId]);

    // Update form when date changes
    useEffect(() => {
        if (viewMode === 'HISTORY' || viewMode === 'SUBMIT') {
            const dateToSearch = viewMode === 'SUBMIT' ? new Date().toISOString().split('T')[0] : selectedDate;
            const existingLog = logs.find(log => log.date === dateToSearch);
            if (existingLog) {
                setAchievements(existingLog.achievements || '');
                setChallenges(existingLog.challenges || '');
                setLogExists(true);
            } else {
                setAchievements('');
                setChallenges('');
                setLogExists(false);
            }
        }
    }, [selectedDate, logs, viewMode]);

    const exportToExcel = async () => {
        try {
            if (logs.length === 0) {
                showAlert("No Data", "There are no appraisals to export for this month.", "warning");
                return;
            }

            const data = logs.map(log => ({
                Date: log.date,
                Achievements: log.achievements,
                Challenges: log.challenges
            }));

            // Create worksheet
            const ws = XLSX.utils.json_to_sheet(data, { origin: "A5" } as any);

            // Add Header Info
            XLSX.utils.sheet_add_aoa(ws, [
                ["Appraisal Report"],
                ["Name:", userInfo?.name || "N/A"],
                ["Department:", userInfo?.department || "N/A"],
                ["Period:", currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })],
                []
            ], { origin: "A1" });

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Appraisals");

            const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
            const uri = ExpoFileSystem.documentDirectory + `Appraisals_${currentMonth.getFullYear()}_${currentMonth.getMonth() + 1}.xlsx`;

            await ExpoFileSystem.writeAsStringAsync(uri, wbout, {
                encoding: 'base64'
            });

            await ExpoSharing.shareAsync(uri, {
                mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                dialogTitle: 'Export Appraisals to Excel'
            });

        } catch (error) {
            console.error("Export Excel Error:", error);
            showAlert("Export Failed", "Failed to export to Excel.", "error");
        }
    };

    const exportToWord = async () => {
        try {
            if (logs.length === 0) {
                showAlert("No Data", "There are no appraisals to export for this month.", "warning");
                return;
            }

            const children = [];

            children.push(new Paragraph({
                text: "Appraisal Report",
                heading: HeadingLevel.TITLE,
                spacing: { after: 200 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Name: ", bold: true }),
                    new TextRun({ text: userInfo?.name || "N/A" })
                ]
            }));
            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Department: ", bold: true }),
                    new TextRun({ text: userInfo?.department || "N/A" })
                ]
            }));
            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Period: ", bold: true }),
                    new TextRun({ text: currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' }) })
                ],
                spacing: { after: 400 }
            }));

            logs.forEach(log => {
                children.push(new Paragraph({
                    text: `Date: ${log.date}`,
                    heading: HeadingLevel.HEADING_2,
                    spacing: { before: 400 }
                }));
                children.push(new Paragraph({
                    children: [
                        new TextRun({ text: "Achievements:", bold: true }),
                    ]
                }));
                children.push(new Paragraph({
                    text: log.achievements
                }));
                children.push(new Paragraph({
                    children: [
                        new TextRun({ text: "Challenges:", bold: true }),
                    ]
                }));
                children.push(new Paragraph({
                    text: log.challenges
                }));
            });

            const doc = new Document({
                sections: [{
                    properties: {},
                    children: children,
                }],
            });

            const base64 = await Packer.toBase64String(doc);
            const uri = ExpoFileSystem.documentDirectory + `Appraisals_${currentMonth.getFullYear()}_${currentMonth.getMonth() + 1}.docx`;

            await ExpoFileSystem.writeAsStringAsync(uri, base64, {
                encoding: 'base64'
            });

            await ExpoSharing.shareAsync(uri, {
                mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                dialogTitle: 'Export Appraisals to Word'
            });

        } catch (error) {
            console.error("Export Word Error:", error);
            showAlert("Export Failed", "Failed to export to Word.", "error");
        }
    };

    const handleSubmit = async () => {
        if (!achievements.trim() || !challenges.trim()) {
            showAlert("Required Info", "Please fill in both fields.", "warning");
            return;
        }

        try {
            setIsSubmitting(true);
            const dateToSubmit = viewMode === 'SUBMIT' ? new Date().toISOString().split('T')[0] : selectedDate;
            await submitDailyLog({
                achievements: achievements.trim(),
                challenges: challenges.trim(),
                date: dateToSubmit
            });

            showAlert("Success", "Daily appraisal saved.", "success");
            fetchMyHistory();
        } catch (error: any) {
            console.error("Failed to submit:", error);
            showAlert("Error", "Failed to save appraisal.", "error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const markedDates = useMemo(() => {
        const marks: any = {};
        logs.forEach(log => {
            marks[log.date] = { marked: true, dotColor: colors.primary };
        });
        marks[selectedDate] = { ...marks[selectedDate], selected: true, selectedColor: colors.primary };
        return marks;
    }, [logs, selectedDate, colors.primary]);

    const renderStaffItem = ({ item }: { item: any }) => (
        <TouchableOpacity
            style={[styles.staffCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => {
                router.push({
                    pathname: "/manage-appraisals",
                    params: { userId: item.userId || item.id, userName: item.name }
                });
            }}
        >
            <View style={[styles.staffAvatar, { backgroundColor: colors.primary + '20' }]}>
                <Text style={[styles.staffAvatarText, { color: colors.primary }]}>
                    {(item.name || 'U').charAt(0).toUpperCase()}
                </Text>
            </View>
            <View style={styles.staffInfo}>
                <Text style={[styles.staffName, { color: colors.text }]}>{item.name}</Text>
                <Text style={[styles.staffRole, { color: colors.textSecondary }]}>
                    {item.role || 'Staff Member'}
                </Text>
            </View>
            <View style={styles.submissionStats}>
                <View style={[styles.statBadge, { backgroundColor: item.submissionCount > 0 ? colors.successBackground : colors.border + '40' }]}>
                    <Text style={[styles.statBadgeText, { color: item.submissionCount > 0 ? colors.success : colors.textSecondary }]}>
                        {item.submissionCount || 0} Logs
                    </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar barStyle={actualTheme === 'dark' ? 'light-content' : 'dark-content'} />

            {/* Header */}
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitle, { color: colors.text }]}>
                    {externalUserName ? `${externalUserName}'s History` : (viewMode === 'STAFF_LIST' ? 'Staff Appraisals' : 'Appraisals')}
                </Text>
                <TouchableOpacity onPress={() => viewMode === 'STAFF_LIST' ? fetchStaffList() : fetchMyHistory()} style={styles.backButton}>
                    <Ionicons name="refresh" size={20} color={colors.primary} />
                </TouchableOpacity>
            </View>

            {/* View Mode Toggle */}
            {!externalUserId && (
                <View style={[styles.modeToggleContainer, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                    {isManagement && (
                        <TouchableOpacity
                            style={[styles.modeTab, viewMode === 'STAFF_LIST' && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
                            onPress={() => setViewMode('STAFF_LIST')}
                        >
                            <Text style={[styles.modeTabText, { color: viewMode === 'STAFF_LIST' ? colors.primary : colors.textSecondary }]}>Staff List</Text>
                        </TouchableOpacity>
                    )}
                    <TouchableOpacity
                        style={[styles.modeTab, viewMode === 'SUBMIT' && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
                        onPress={() => setViewMode('SUBMIT')}
                    >
                        <Text style={[styles.modeTabText, { color: viewMode === 'SUBMIT' ? colors.primary : colors.textSecondary }]}>Daily Log</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.modeTab, viewMode === 'HISTORY' && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
                        onPress={() => setViewMode('HISTORY')}
                    >
                        <Text style={[styles.modeTabText, { color: viewMode === 'HISTORY' ? colors.primary : colors.textSecondary }]}>History</Text>
                    </TouchableOpacity>
                </View>
            )}

            {viewMode === 'STAFF_LIST' ? (
                <View style={{ flex: 1 }}>
                    {/* Month Selector for Staff List */}
                    <View style={[styles.monthSelector, { backgroundColor: colors.card }]}>
                        <TouchableOpacity onPress={() => {
                            const prev = new Date(currentMonth);
                            prev.setMonth(prev.getMonth() - 1);
                            setCurrentMonth(prev);
                        }}>
                            <Ionicons name="chevron-back" size={24} color={colors.primary} />
                        </TouchableOpacity>
                        <Text style={[styles.monthLabel, { color: colors.text }]}>
                            {currentMonth.toLocaleString('default', { month: 'long', year: 'numeric' })}
                        </Text>
                        <TouchableOpacity onPress={() => {
                            const next = new Date(currentMonth);
                            next.setMonth(next.getMonth() + 1);
                            setCurrentMonth(next);
                        }}>
                            <Ionicons name="chevron-forward" size={24} color={colors.primary} />
                        </TouchableOpacity>
                    </View>

                    {loading ? (
                        <View style={styles.centered}>
                            <ActivityIndicator size="large" color={colors.primary} />
                        </View>
                    ) : (
                        <FlatList
                            data={staffList}
                            keyExtractor={(item, index) => (item.userId || item.id || index).toString()}
                            renderItem={renderStaffItem}
                            contentContainerStyle={styles.staffListContent}
                            ListEmptyComponent={() => (
                                <View style={styles.centered}>
                                    <MaterialCommunityIcons name="account-search-outline" size={60} color={colors.border} />
                                    <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No staff submissions found.</Text>
                                </View>
                            )}
                        />
                    )}
                </View>
            ) : viewMode === 'HISTORY' ? (
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                        {/* Export Buttons */}
                        <View style={styles.exportContainer}>
                            <TouchableOpacity style={[styles.exportButton, { backgroundColor: '#107c41' }]} onPress={exportToExcel}>
                                <MaterialCommunityIcons name="microsoft-excel" size={20} color="#fff" />
                                <Text style={styles.exportButtonText}>Excel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.exportButton, { backgroundColor: '#2b579a' }]} onPress={exportToWord}>
                                <MaterialCommunityIcons name="file-word" size={20} color="#fff" />
                                <Text style={styles.exportButtonText}>Word</Text>
                            </TouchableOpacity>
                        </View>
                        {/* Calendar */}
                        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                            <Calendar
                                current={selectedDate}
                                onDayPress={(day: any) => setSelectedDate(day.dateString)}
                                onMonthChange={(month: any) => {
                                    setCurrentMonth(new Date(month.year, month.month - 1));
                                }}
                                markedDates={markedDates}
                                theme={{
                                    backgroundColor: colors.card,
                                    calendarBackground: colors.card,
                                    textSectionTitleColor: colors.textSecondary,
                                    selectedDayBackgroundColor: colors.primary,
                                    selectedDayTextColor: '#ffffff',
                                    todayTextColor: colors.primary,
                                    dayTextColor: colors.text,
                                    textDisabledColor: colors.textSecondary + '40',
                                    dotColor: colors.primary,
                                    selectedDotColor: '#ffffff',
                                    arrowColor: colors.primary,
                                    monthTextColor: colors.text,
                                    indicatorColor: colors.primary,
                                    textDayFontWeight: '500',
                                    textMonthFontWeight: 'bold',
                                    textDayHeaderFontWeight: '600',
                                }}
                            />
                        </View>

                        {/* Date Info */}
                        <View style={styles.dateHeader}>
                            <View style={[styles.dateIconBox, { backgroundColor: colors.primary + '15' }]}>
                                <Ionicons name="calendar" size={20} color={colors.primary} />
                            </View>
                            <Text style={[styles.dateHeaderText, { color: colors.text }]}>
                                {new Date(selectedDate).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                            </Text>
                        </View>

                        {/* Form */}
                        <View style={[styles.formContainer, !!externalUserId && { opacity: 0.8 }]}>
                            <View style={styles.inputGroup}>
                                <View style={styles.labelRow}>
                                    <Text style={[styles.label, { color: colors.text }]}>Achievements</Text>
                                    {logExists && (
                                        <View style={[styles.statusBadge, { backgroundColor: colors.successBackground }]}>
                                            <Text style={[styles.statusBadgeText, { color: colors.success }]}>Submitted</Text>
                                        </View>
                                    )}
                                </View>
                                <TextInput
                                    placeholder="Achievements..."
                                    multiline
                                    value={achievements}
                                    onChangeText={setAchievements}
                                    editable={!externalUserId && !loading}
                                    selectTextOnFocus={!externalUserId}
                                    style={[
                                        styles.textArea,
                                        {
                                            backgroundColor: !!externalUserId ? colors.background : colors.card,
                                            color: !!externalUserId ? colors.textSecondary : colors.text,
                                            borderColor: colors.border
                                        }
                                    ]}
                                />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: colors.text }]}>Challenges</Text>
                                <TextInput
                                    placeholder="Challenges..."
                                    multiline
                                    value={challenges}
                                    onChangeText={setChallenges}
                                    editable={!externalUserId && !loading}
                                    selectTextOnFocus={!externalUserId}
                                    style={[
                                        styles.textArea,
                                        {
                                            backgroundColor: !!externalUserId ? colors.background : colors.card,
                                            color: !!externalUserId ? colors.textSecondary : colors.text,
                                            borderColor: colors.border
                                        }
                                    ]}
                                />
                            </View>

                            {!externalUserId && (
                                <TouchableOpacity
                                    style={[styles.submitButton, { backgroundColor: colors.primary }, isSubmitting && { opacity: 0.7 }]}
                                    onPress={handleSubmit}
                                    disabled={isSubmitting || loading}
                                >
                                    {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>{logExists ? 'Update' : 'Submit'}</Text>}
                                </TouchableOpacity>
                            )}
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            ) : (
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                        <View style={styles.infoCard}>
                            <Ionicons name="information-circle" size={24} color={colors.primary} />
                            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                                Record your daily achievements and any challenges for today.
                            </Text>
                        </View>

                        <View style={styles.dateHeader}>
                            <View style={[styles.dateIconBox, { backgroundColor: colors.primary + '15' }]}>
                                <Ionicons name="calendar" size={20} color={colors.primary} />
                            </View>
                            <Text style={[styles.dateHeaderText, { color: colors.text }]}>
                                Today: {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                            </Text>
                        </View>

                        <View style={styles.formContainer}>
                            <View style={styles.inputGroup}>
                                <View style={styles.labelRow}>
                                    <Text style={[styles.label, { color: colors.text }]}>Achievements</Text>
                                    {logExists && (
                                        <View style={[styles.statusBadge, { backgroundColor: colors.successBackground }]}>
                                            <Text style={[styles.statusBadgeText, { color: colors.success }]}>Submitted</Text>
                                        </View>
                                    )}
                                </View>
                                <TextInput
                                    placeholder="What did you accomplish today?"
                                    multiline
                                    value={achievements}
                                    onChangeText={setAchievements}
                                    style={[styles.textArea, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border, minHeight: 150 }]}
                                />
                            </View>

                            <View style={styles.inputGroup}>
                                <Text style={[styles.label, { color: colors.text }]}>Challenges</Text>
                                <TextInput
                                    placeholder="Any blockers or difficulties?"
                                    multiline
                                    value={challenges}
                                    onChangeText={setChallenges}
                                    style={[styles.textArea, { backgroundColor: colors.card, color: colors.text, borderColor: colors.border, minHeight: 120 }]}
                                />
                            </View>

                            <TouchableOpacity
                                style={[styles.submitButton, { backgroundColor: colors.primary }, isSubmitting && { opacity: 0.7 }]}
                                onPress={handleSubmit}
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitButtonText}>{logExists ? 'Update Today\'s Log' : 'Submit Today\'s Log'}</Text>}
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            )}

            <CustomAlert visible={alertVisible} title={alertTitle} message={alertMessage} type={alertType} onClose={() => setAlertVisible(false)} />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
    backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
    headerTitle: { fontSize: 18, fontWeight: '700' },
    modeToggleContainer: { flexDirection: 'row', borderBottomWidth: 1 },
    modeTab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
    modeTabText: { fontSize: 14, fontWeight: '700' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
    monthSelector: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20 },
    monthLabel: { fontSize: 16, fontWeight: '700' },
    staffListContent: { padding: 16 },
    staffCard: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, borderWidth: 1, marginBottom: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4 },
    staffAvatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    staffAvatarText: { fontSize: 18, fontWeight: 'bold' },
    staffInfo: { flex: 1 },
    staffName: { fontSize: 15, fontWeight: '700' },
    staffRole: { fontSize: 12 },
    submissionStats: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    statBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
    statBadgeText: { fontSize: 11, fontWeight: '700' },
    scrollContent: { padding: 16 },
    card: { borderRadius: 16, overflow: 'hidden', borderWidth: 1, marginBottom: 20 },
    dateHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    dateIconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
    dateHeaderText: { fontSize: 16, fontWeight: '700' },
    formContainer: { gap: 16 },
    inputGroup: { marginBottom: 8 },
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
    label: { fontSize: 14, fontWeight: '700' },
    statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
    statusBadgeText: { fontSize: 10, fontWeight: '700' },
    textArea: { borderRadius: 12, padding: 14, fontSize: 14, borderWidth: 1, minHeight: 100 },
    infoCard: { flexDirection: 'row', padding: 16, borderRadius: 12, backgroundColor: 'rgba(0, 135, 81, 0.1)', marginBottom: 20, alignItems: 'flex-start' },
    infoText: { flex: 1, marginLeft: 12, fontSize: 13, lineHeight: 18 },
    submitButton: { borderRadius: 12, height: 52, justifyContent: 'center', alignItems: 'center', marginTop: 10, marginBottom: 30 },
    submitButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
    emptyText: { marginTop: 12, fontSize: 14, textAlign: 'center' },
    exportContainer: { flexDirection: 'row', gap: 10, marginBottom: 15 },
    exportButton: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, gap: 6 },
    exportButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 }
});
