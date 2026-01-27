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

    const isManagement = userRole && ['ADMIN', 'CEO', 'DEPARTMENT_HEAD', 'ME_QC', 'HOD'].includes(userRole);

    // AI/UI State
    const [viewMode, setViewMode] = useState<ViewMode>(
        (externalUserId || !isManagement) ? 'HISTORY' : 'STAFF_LIST'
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
        if (viewMode === 'HISTORY') {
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
        if (viewMode === 'HISTORY') {
            const dateToSearch = selectedDate;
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
            // Calculate all days in the current month
            const year = currentMonth.getFullYear();
            const month = currentMonth.getMonth();
            const daysInMonth = new Date(year, month + 1, 0).getDate();

            // Build data rows for each day of the month
            const tableData = [];

            for (let day = 1; day <= daysInMonth; day++) {
                const dayStr = day < 10 ? `0${day}` : `${day}`;
                const monthStr = (month + 1) < 10 ? `0${month + 1}` : `${month + 1}`;
                const dateKey = `${year}-${monthStr}-${dayStr}`;

                const currentDate = new Date(year, month, day);
                const dayName = currentDate.toLocaleDateString('en-US', { weekday: 'long' });

                // Find existing log for this date
                const log = logs.find(l => l.date === dateKey);

                // Separate achievements and challenges into their own columns
                const achievements = log?.achievements || "";
                const challenges = log?.challenges || "";

                tableData.push([
                    dayName,           // Day column
                    day,               // Date column
                    achievements,      // Achievements column
                    challenges         // Challenges column
                ]);
            }

            // Create a new workbook with cellStyles enabled
            const wb = XLSX.utils.book_new();
            wb.Props = {
                Title: "TBG Monthly Timesheet",
                Subject: "Employee Appraisal",
                Author: userInfo?.name || "TBG",
                CreatedDate: new Date()
            };

            const ws = XLSX.utils.aoa_to_sheet([]);

            // Add title with professional styling
            XLSX.utils.sheet_add_aoa(ws, [
                ["TBG Monthly Timesheet"]
            ], { origin: "A1" });

            // Merge title cells for better appearance (A1:D1)
            if (!ws['!merges']) ws['!merges'] = [];
            ws['!merges'].push({ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } });

            // Add empty row for spacing
            XLSX.utils.sheet_add_aoa(ws, [[""]], { origin: "A2" });

            // Add header information (rows 3-5)
            XLSX.utils.sheet_add_aoa(ws, [
                ["Name:", userInfo?.name || "N/A"],
                ["Designation:", userInfo?.department || "N/A"],
                ["Month:", currentMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })]
            ], { origin: "A3" });

            // Add empty row for spacing
            XLSX.utils.sheet_add_aoa(ws, [[""]], { origin: "A6" });

            // Add table headers (row 7)
            XLSX.utils.sheet_add_aoa(ws, [
                ["Day", "Date", "Achievements", "Challenges"]
            ], { origin: "A7" });

            // Add table data starting from row 8
            XLSX.utils.sheet_add_aoa(ws, tableData, { origin: "A8" });

            // Set column widths for better readability
            ws['!cols'] = [
                { wch: 15 },  // Day - wider for full day names
                { wch: 10 },  // Date
                { wch: 55 },  // Achievements - wider for content
                { wch: 55 }   // Challenges - wider for content
            ];

            // Initialize rows array
            if (!ws['!rows']) ws['!rows'] = [];

            // Style title (row 1)
            const titleCell = 'A1';
            if (!ws[titleCell]) ws[titleCell] = { t: 's', v: 'TBG Monthly Timesheet' };
            ws[titleCell].s = {
                font: { bold: true, sz: 18, color: { rgb: "FFFFFF" }, name: "Calibri" },
                fill: { fgColor: { rgb: "4472C4" } },
                alignment: { horizontal: "center", vertical: "center" }
            };
            ws['!rows'][0] = { hpt: 30 }; // Title row height

            // Style header information section
            const headerInfoCells = [
                { cell: 'A3', label: true },
                { cell: 'B3', label: false },
                { cell: 'A4', label: true },
                { cell: 'B4', label: false },
                { cell: 'A5', label: true },
                { cell: 'B5', label: false }
            ];

            headerInfoCells.forEach(({ cell, label }) => {
                if (ws[cell]) {
                    ws[cell].s = {
                        font: {
                            bold: label,
                            sz: 11,
                            name: "Calibri",
                            color: { rgb: label ? "000000" : "404040" }
                        },
                        alignment: { horizontal: "left", vertical: "center" },
                        fill: { fgColor: { rgb: "F8F9FA" } }
                    };
                }
            });

            // Style table headers (row 7)
            for (let C = 0; C <= 3; C++) {
                const cellRef = XLSX.utils.encode_cell({ r: 6, c: C });
                if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' };
                ws[cellRef].s = {
                    font: { bold: true, sz: 12, color: { rgb: "FFFFFF" }, name: "Calibri" },
                    fill: { fgColor: { rgb: "4472C4" } },
                    alignment: { horizontal: "center", vertical: "center" },
                    border: {
                        top: { style: "medium", color: { rgb: "000000" } },
                        bottom: { style: "medium", color: { rgb: "000000" } },
                        left: { style: "thin", color: { rgb: "000000" } },
                        right: { style: "thin", color: { rgb: "000000" } }
                    }
                };
            }
            ws['!rows'][6] = { hpt: 25 }; // Header row height

            // Style data rows with borders and YELLOW WEEKEND HIGHLIGHTING
            for (let R = 7; R < 7 + daysInMonth; R++) {
                const dayCell = XLSX.utils.encode_cell({ r: R, c: 0 });
                const dateCell = XLSX.utils.encode_cell({ r: R, c: 1 });
                const achievementsCell = XLSX.utils.encode_cell({ r: R, c: 2 });
                const challengesCell = XLSX.utils.encode_cell({ r: R, c: 3 });

                // Check if this row is a weekend (Saturday or Sunday)
                const dayValue = ws[dayCell]?.v;
                const isWeekend = dayValue === 'Saturday' || dayValue === 'Sunday';

                // YELLOW background for weekends, white for weekdays
                const fillColor = isWeekend ? "FFFF00" : "FFFFFF";

                // Apply styling to all cells in the row
                [dayCell, dateCell, achievementsCell, challengesCell].forEach((cellRef, idx) => {
                    if (!ws[cellRef]) ws[cellRef] = { t: 's', v: '' };

                    ws[cellRef].s = {
                        font: {
                            sz: 11,
                            name: "Calibri",
                            bold: idx === 0, // Bold for day names
                            color: { rgb: "000000" }
                        },
                        fill: { fgColor: { rgb: fillColor } },
                        alignment: {
                            horizontal: idx < 2 ? "center" : "left",
                            vertical: "top",
                            wrapText: true
                        },
                        border: {
                            top: { style: "thin", color: { rgb: "CCCCCC" } },
                            bottom: { style: "thin", color: { rgb: "CCCCCC" } },
                            left: { style: "thin", color: { rgb: "CCCCCC" } },
                            right: { style: "thin", color: { rgb: "CCCCCC" } }
                        }
                    };
                });

                // Set row height for data rows (taller for wrapped text)
                ws['!rows'][R] = { hpt: 30 };
            }

            // Add worksheet to workbook
            XLSX.utils.book_append_sheet(wb, ws, "Timesheet");

            // Write workbook with cellStyles enabled
            const wbout = XLSX.write(wb, {
                type: 'base64',
                bookType: 'xlsx',
                cellStyles: true,
                bookSST: false
            });

            const fileName = `${userInfo?.name.replace(/\s+/g, '_')}_Timesheet_${currentMonth.toLocaleString('en-US', { month: 'short' })}_${year}.xlsx`;
            const uri = ExpoFileSystem.documentDirectory + fileName;

            await ExpoFileSystem.writeAsStringAsync(uri, wbout, {
                encoding: 'base64'
            });

            await ExpoSharing.shareAsync(uri, {
                mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                dialogTitle: 'Export Monthly Timesheet'
            });

            showAlert("Success", "Timesheet exported successfully!", "success");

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

            const year = currentMonth.getFullYear();
            const month = currentMonth.getMonth();
            const monthName = currentMonth.toLocaleString('en-US', { month: 'long' });

            // Calculate statistics
            const totalDays = logs.length;
            const daysInMonth = new Date(year, month + 1, 0).getDate();
            const completionRate = ((totalDays / daysInMonth) * 100).toFixed(1);

            const children = [];

            // ========== COVER PAGE ==========
            // Company Header
            children.push(new Paragraph({
                text: "TBG",
                alignment: "center",
                spacing: { after: 100 },
                style: "Heading1"
            }));

            children.push(new Paragraph({
                text: "MONTHLY APPRAISAL REPORT",
                alignment: "center",
                spacing: { after: 200, before: 100 },
                style: "Heading1"
            }));

            // Horizontal line separator
            children.push(new Paragraph({
                text: "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
                alignment: "center",
                spacing: { after: 300 }
            }));

            // Report Details Box
            children.push(new Paragraph({
                text: "REPORT DETAILS",
                alignment: "center",
                spacing: { after: 200, before: 200 },
                style: "Heading2"
            }));

            // Employee Information Table
            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Employee Name:  ", bold: true, size: 24 }),
                    new TextRun({ text: userInfo?.name || "N/A", size: 24 })
                ],
                spacing: { after: 150 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Department:  ", bold: true, size: 24 }),
                    new TextRun({ text: userInfo?.department || "N/A", size: 24 })
                ],
                spacing: { after: 150 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Reporting Period:  ", bold: true, size: 24 }),
                    new TextRun({ text: `${monthName} ${year}`, size: 24 })
                ],
                spacing: { after: 150 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Report Generated:  ", bold: true, size: 24 }),
                    new TextRun({
                        text: new Date().toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric'
                        }), size: 24
                    })
                ],
                spacing: { after: 400 }
            }));

            // Page Break
            children.push(new Paragraph({
                text: "",
                pageBreakBefore: true
            }));

            // ========== EXECUTIVE SUMMARY ==========
            children.push(new Paragraph({
                text: "EXECUTIVE SUMMARY",
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 200, before: 200 }
            }));

            const missedDays = daysInMonth - totalDays;

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Total Days in Month:  ", bold: true }),
                    new TextRun({ text: `${daysInMonth} days` })
                ],
                spacing: { after: 100 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Entries Submitted:  ", bold: true }),
                    new TextRun({ text: `${totalDays} days` })
                ],
                spacing: { after: 100 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Days Without Entry:  ", bold: true }),
                    new TextRun({ text: `${missedDays} days`, color: missedDays > 0 ? "C44E00" : "0F7C41" })
                ],
                spacing: { after: 100 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({ text: "Completion Rate:  ", bold: true }),
                    new TextRun({ text: `${completionRate}%`, color: parseFloat(completionRate) >= 80 ? "0F7C41" : "C44E00" })
                ],
                spacing: { after: 300 }
            }));

            children.push(new Paragraph({
                text: "This comprehensive report provides a complete day-by-day summary of all activities for the specified month. Each day includes recorded achievements and challenges, or indicates when no activity was logged.",
                spacing: { after: 400 }
            }));

            // ========== COMPLETE MONTHLY SUMMARY ==========
            children.push(new Paragraph({
                text: "COMPLETE MONTHLY SUMMARY",
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 300, before: 400 }
            }));

            children.push(new Paragraph({
                text: "The following section contains a day-by-day breakdown of all activities for the entire month:",
                spacing: { after: 400 },
                italics: true
            }));

            // Create a map of logs by date for quick lookup
            const logsByDate = new Map();
            logs.forEach(log => {
                logsByDate.set(log.date, log);
            });

            // Generate entries for EVERY day of the month
            for (let day = 1; day <= daysInMonth; day++) {
                const dayStr = day < 10 ? `0${day}` : `${day}`;
                const monthStr = (month + 1) < 10 ? `0${month + 1}` : `${month + 1}`;
                const dateKey = `${year}-${monthStr}-${dayStr}`;

                const currentDate = new Date(year, month, day);
                const dayName = currentDate.toLocaleDateString('en-US', { weekday: 'long' });
                const formattedDate = currentDate.toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });

                const log = logsByDate.get(dateKey);
                const isWeekend = dayName === 'Saturday' || dayName === 'Sunday';
                const hasEntry = !!log;

                // Entry Header with Date
                children.push(new Paragraph({
                    children: [
                        new TextRun({
                            text: `${dayName}, ${formattedDate}`,
                            bold: true,
                            size: 26,
                            color: isWeekend ? "9CA3AF" : "2E5090"
                        }),
                        new TextRun({
                            text: isWeekend ? "  [Weekend]" : (hasEntry ? "  ✓" : "  ✗"),
                            bold: true,
                            size: 22,
                            color: isWeekend ? "9CA3AF" : (hasEntry ? "0F7C41" : "DC2626")
                        })
                    ],
                    spacing: { before: 300, after: 150 },
                    border: {
                        bottom: {
                            color: isWeekend ? "E5E7EB" : (hasEntry ? "2E5090" : "FCA5A5"),
                            space: 1,
                            style: "single",
                            size: 6
                        }
                    },
                    shading: isWeekend ? {
                        fill: "F9FAFB",
                        type: "clear"
                    } : undefined
                }));

                if (hasEntry) {
                    // Achievements Section
                    children.push(new Paragraph({
                        children: [
                            new TextRun({
                                text: "✓ ACHIEVEMENTS",
                                bold: true,
                                size: 22,
                                color: "0F7C41"
                            })
                        ],
                        spacing: { before: 200, after: 100 }
                    }));

                    children.push(new Paragraph({
                        text: log.achievements || "No achievements recorded",
                        spacing: { after: 200, before: 50 },
                        indent: { left: 360 }
                    }));

                    // Challenges Section
                    children.push(new Paragraph({
                        children: [
                            new TextRun({
                                text: "⚠ CHALLENGES",
                                bold: true,
                                size: 22,
                                color: "C44E00"
                            })
                        ],
                        spacing: { before: 100, after: 100 }
                    }));

                    children.push(new Paragraph({
                        text: log.challenges || "No challenges recorded",
                        spacing: { after: 200, before: 50 },
                        indent: { left: 360 }
                    }));
                } else {
                    // No entry for this day
                    children.push(new Paragraph({
                        children: [
                            new TextRun({
                                text: isWeekend ? "⊗ WEEKEND - No Entry Required" : "⊗ NO ACTIVITY RECORDED",
                                bold: true,
                                size: 22,
                                color: isWeekend ? "9CA3AF" : "DC2626",
                                italics: true
                            })
                        ],
                        spacing: { before: 200, after: 200 },
                        indent: { left: 360 }
                    }));

                    if (!isWeekend) {
                        children.push(new Paragraph({
                            text: "No appraisal entry was submitted for this day. This may indicate absence, leave, or missing submission.",
                            spacing: { after: 200, before: 50 },
                            indent: { left: 360 },
                            italics: true
                        }));
                    }
                }

                // Separator line between days (except for last day)
                if (day < daysInMonth) {
                    children.push(new Paragraph({
                        text: "─────────────────────────────────────────────────────────────",
                        alignment: "center",
                        spacing: { before: 200, after: 200 }
                    }));
                }
            }

            // ========== FOOTER SECTION ==========
            children.push(new Paragraph({
                text: "",
                spacing: { before: 600 }
            }));

            children.push(new Paragraph({
                text: "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━",
                alignment: "center",
                spacing: { before: 400, after: 200 }
            }));

            children.push(new Paragraph({
                text: "END OF REPORT",
                alignment: "center",
                spacing: { after: 100 }
            }));

            children.push(new Paragraph({
                children: [
                    new TextRun({
                        text: "This is a system-generated document. ",
                        italics: true,
                        size: 18
                    }),
                    new TextRun({
                        text: `Generated on ${new Date().toLocaleString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                        })}`,
                        italics: true,
                        size: 18
                    })
                ],
                alignment: "center",
                spacing: { after: 100 }
            }));

            // Create the document with proper styling
            const doc = new Document({
                sections: [{
                    properties: {
                        page: {
                            margin: {
                                top: 1440,    // 1 inch
                                right: 1440,  // 1 inch
                                bottom: 1440, // 1 inch
                                left: 1440    // 1 inch
                            }
                        }
                    },
                    children: children,
                }],
                styles: {
                    paragraphStyles: [
                        {
                            id: "Heading1",
                            name: "Heading 1",
                            basedOn: "Normal",
                            next: "Normal",
                            run: {
                                size: 32,
                                bold: true,
                                color: "2E5090"
                            },
                            paragraph: {
                                spacing: {
                                    after: 240,
                                    before: 240
                                }
                            }
                        },
                        {
                            id: "Heading2",
                            name: "Heading 2",
                            basedOn: "Normal",
                            next: "Normal",
                            run: {
                                size: 28,
                                bold: true,
                                color: "2E5090"
                            },
                            paragraph: {
                                spacing: {
                                    after: 200,
                                    before: 200
                                }
                            }
                        }
                    ]
                }
            });

            const base64 = await Packer.toBase64String(doc);
            const fileName = `${userInfo?.name.replace(/\s+/g, '_')}_Appraisal_${monthName}_${year}.docx`;
            const uri = ExpoFileSystem.documentDirectory + fileName;

            await ExpoFileSystem.writeAsStringAsync(uri, base64, {
                encoding: 'base64'
            });

            await ExpoSharing.shareAsync(uri, {
                mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                dialogTitle: 'Export Monthly Appraisal Report'
            });

            showAlert("Success", "Appraisal report exported successfully!", "success");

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
            const dateToSubmit = selectedDate;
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
                    {userRole !== 'CEO' && (
                        <TouchableOpacity
                            style={[styles.modeTab, viewMode === 'HISTORY' && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
                            onPress={() => setViewMode('HISTORY')}
                        >
                            <Text style={[styles.modeTabText, { color: viewMode === 'HISTORY' ? colors.primary : colors.textSecondary }]}>My Appraisals</Text>
                        </TouchableOpacity>
                    )}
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
            ) : (
                <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{ flex: 1 }}>
                    <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
                        {/* Informational Message */}
                        <View style={styles.infoCard}>
                            <Ionicons name="information-circle" size={24} color={colors.primary} />
                            <Text style={[styles.infoText, { color: colors.textSecondary }]}>
                                Select a date on the calendar to view, submit, or update your daily appraisal log.
                            </Text>
                        </View>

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
                                    editable={!externalUserId && userRole !== 'CEO' && !loading}
                                    selectTextOnFocus={!externalUserId && userRole !== 'CEO'}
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
                                    editable={!externalUserId && userRole !== 'CEO' && !loading}
                                    selectTextOnFocus={!externalUserId && userRole !== 'CEO'}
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

                            {!externalUserId && userRole !== 'CEO' && (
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
