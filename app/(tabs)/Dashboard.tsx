import AuthenticatedImage from "@/components/AuthenticatedImage";
import CustomAlert, { AlertButton, AlertType } from "@/components/CustomAlert";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { clockIn, clockOut, getAttendanceStatus, getBranchLocations, getCurrentUser, getImageUrl, getMyAttendanceMetrics, getStaffAttendance, setAuthToken } from "@/services/api";
import { getToken, getUserId } from "@/services/auth";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";

import {
    ActivityIndicator,
    Dimensions,
    Modal,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';


// Constants for branch caching
const BRANCH_CACHE_KEY = "@urni_branch_locations";
const BRANCH_CACHE_TIMESTAMP_KEY = "@urni_branch_cache_timestamp";

const BRANCH_CACHE_MAX_AGE_MS = 60 * 1000; // 1 minute in milliseconds
// const BRANCH_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; 
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');



interface WorkSummary {
    hoursWorked: number;
    minutesWorked: number;
    timeInOffice: string;
    clockInTime?: string;
    clockOutTime?: string;
    breakTime?: number;
}

interface StaffAttendance {
    id: string;
    userId: string;
    userName?: string;
    // status: 'ON_TIME' | 'LATE' | 'ABSENT' | 'PRESENT' | 'EARLY_EXIT' | 'ON_LEAVE'; // Updated to match likely backend values
    status: string;
    clockIn: string; // Changed from clock_in_time
    clockOut?: string; // Changed from clock_out_time
    hoursWorked?: string | number;
    branch?: string;
}



const formatTime = (date: Date) => {
    return date.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
};

const formatDate = (date: Date) => {
    return date.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
    });
};

export default function DashboardScreen() {
    const router = useRouter();
    const { userRole, logout } = useAuth();
    const { actualTheme, setTheme, colors } = useTheme();
    const [actionLoading, setActionLoading] = useState(false);
    const [isFetching, setIsFetching] = useState(true);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [isClockedIn, setIsClockedIn] = useState(false);
    const [hasClockedOutToday, setHasClockedOutToday] = useState(false);
    const [clockInTime, setClockInTime] = useState<string | null>(null);
    const [clockOutTime, setClockOutTime] = useState<string | null>(null);
    const [userName, setUserName] = useState("Staff Member");
    const [userProfilePic, setUserProfilePic] = useState<string | null>(null);
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const [userId, setUserId] = useState<string | null>(null);
    const [workSummary, setWorkSummary] = useState<WorkSummary | null>(null);
    const [metrics, setMetrics] = useState<any>(null);
    const [isManager, setIsManager] = useState(false);

    // Staff attendance data (for CEO/ME_QC)
    const [staffAttendance, setStaffAttendance] = useState<StaffAttendance[]>([]);


    const [userBranchId, setUserBranchId] = useState<string | null>(null);
    const [userBranch, setUserBranch] = useState<any>(null); // Store full branch for geofencing
    const [allBranches, setAllBranches] = useState<any[]>([]); // Store all branches for location validation
    const [validBranch, setValidBranch] = useState<any | null>(null); // The branch user is currently at
    const [loadingStaffData, setLoadingStaffData] = useState(false);
    const [isAtValidLocation, setIsAtValidLocation] = useState<boolean | null>(null); // null = checking, true = valid, false = invalid
    const [locationCheckModalVisible, setLocationCheckModalVisible] = useState(false);
    const [isCheckingLocation, setIsCheckingLocation] = useState(false); // Prevent multiple simultaneous checks
    const [locationError, setLocationError] = useState<string | null>(null); // Store last location error
    const locationCheckInProgress = useRef(false); // Track if a location check is in progress

    // Custom Alert State
    const [alertConfig, setAlertConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        type: AlertType;
        buttons: AlertButton[];
    }>({
        visible: false,
        title: "",
        message: "",
        type: "info",
        buttons: [{ text: "OK", style: "default" }],
    });

    // Show custom alert helper
    const showAlert = (
        title: string,
        message: string,
        type: AlertType = "success",
        buttons: AlertButton[] = [{ text: "OK", style: "default" }]
    ) => {
        setAlertConfig({
            visible: true,
            title,
            message,
            type,
            buttons,
        });
    };

    const hideAlert = () => {
        setAlertConfig(prev => ({ ...prev, visible: false }));
    };

    const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);
    const isSuperAdmin = userRole && ['CEO'].includes(userRole);

    // ============ BRANCH CACHING FUNCTIONS ============

    /**
     * Load branches from cache if valid, otherwise fetch from server
     * Returns true if branches were loaded successfully
     */
    const loadCachedBranches = async (): Promise<boolean> => {
        try {
            const cachedTimestamp = await AsyncStorage.getItem(BRANCH_CACHE_TIMESTAMP_KEY);
            const cachedBranches = await AsyncStorage.getItem(BRANCH_CACHE_KEY);

            if (cachedTimestamp && cachedBranches) {
                const cacheAge = Date.now() - parseInt(cachedTimestamp, 10);

                // If cache is less than 24 hours old, use it
                if (cacheAge < BRANCH_CACHE_MAX_AGE_MS) {
                    const branches = JSON.parse(cachedBranches);
                    if (Array.isArray(branches) && branches.length > 0) {
                        setAllBranches(branches);
                        console.log(`[Branch Cache] Loaded ${branches.length} branches from cache (age: ${Math.round(cacheAge / 60000)}min)`);
                        return true;
                    }
                } else {
                    console.log(`[Branch Cache] Cache expired (age: ${Math.round(cacheAge / 3600000)}h), will fetch fresh data`);
                }
            }
            return false;
        } catch (error) {
            console.warn("[Branch Cache] Error loading from cache:", error);
            return false;
        }
    };

    /**
     * Save branches to cache with current timestamp
     */
    const saveBranchesToCache = async (branches: any[]): Promise<void> => {
        try {
            await AsyncStorage.setItem(BRANCH_CACHE_KEY, JSON.stringify(branches));
            await AsyncStorage.setItem(BRANCH_CACHE_TIMESTAMP_KEY, Date.now().toString());
            console.log(`[Branch Cache] Saved ${branches.length} branches to cache`);
        } catch (error) {
            console.warn("[Branch Cache] Error saving to cache:", error);
        }
    };

    /**
     * Fetch branches from server and update cache
     * Returns true if successful
     */
    const fetchAndCacheBranches = async (): Promise<boolean> => {
        try {
            console.log("[Branch API] Fetching branches from server...");
            const branchesRes = await getBranchLocations() as any;
            const branchesData = branchesRes?.data?.data || branchesRes?.data || [];

            if (Array.isArray(branchesData) && branchesData.length > 0) {
                // Ensure GPS coordinates are properly parsed as numbers
                const normalizedBranches = branchesData.map((branch: any) => ({
                    ...branch,
                    gps_lat: parseFloat(String(branch.gps_lat)) || 0,
                    gps_long: parseFloat(String(branch.gps_long)) || 0,
                    radius_meters: parseInt(String(branch.radius_meters), 10) || 100
                }));

                setAllBranches(normalizedBranches);
                await saveBranchesToCache(normalizedBranches);
                console.log(`[Branch API] Loaded and cached ${normalizedBranches.length} branches`);
                return true;
            }
            return false;
        } catch (error) {
            console.error("[Branch API] Error fetching branches:", error);
            return false;
        }
    };

    /**
     * Load branches - first from cache, then from server if needed
     */
    const loadBranches = async (): Promise<void> => {
        // Try loading from cache first
        const cacheHit = await loadCachedBranches();

        if (!cacheHit) {
            // Cache miss or expired, fetch from server
            await fetchAndCacheBranches();
        }
    };

    const fetchData = useCallback(async () => {
        try {
            setIsFetching(true);
            const token = await getToken();
            if (!token) {
                logout(); // Use logout to clean up state
                return;
            }
            setAuthToken(token);

            // 1. Get User Data
            const id = await getUserId();
            let bId = userBranchId; // Local variable to hold branch ID for subsequent calls

            if (id) {
                setUserId(id);
                try {
                    const userRes = await getCurrentUser() as any;
                    const userData = userRes?.data?.data || userRes?.data || userRes;

                    if (userData) {
                        if (userData.name) setUserName(userData.name);
                        const picUrl = userData.profile_pic_url || userData.url;
                        if (picUrl) setUserProfilePic(getImageUrl(picUrl));

                        // Extract branch details
                        const branchDetails = userData.branch;
                        if (branchDetails) {
                            setUserBranch(branchDetails);
                            const fetchedBId = branchDetails.id || branchDetails._id || userData.branch_id;
                            if (fetchedBId) {
                                bId = fetchedBId;
                                setUserBranchId(fetchedBId);
                            }
                        } else if (userData.branch_id) {
                            bId = userData.branch_id;
                            setUserBranchId(userData.branch_id);
                        }

                        if (userData.is_manager) {
                            setIsManager(true);
                        }
                    }
                } catch (e: any) {
                    console.log("User fetch failed", e);
                    if (e?.response?.status === 401) {
                        logout();
                        return;
                    }
                }
            }

            // 2. Load Attendance Status
            try {
                console.log("[Dashboard] Fetching attendance status...");
                const statusRes = await getAttendanceStatus() as any;
                console.log("[Dashboard] Attendance status response:", JSON.stringify(statusRes?.data, null, 2));
                const statusData = statusRes?.data?.data || statusRes?.data || statusRes;
                console.log("[Dashboard] Parsed status data:", statusData);
                if (statusData?.isClockedIn !== undefined) {
                    setIsClockedIn(statusData.isClockedIn);
                    setClockInTime(statusData?.clockInTime || statusData?.clock_in_time || null);
                    setClockOutTime(statusData?.clockOutTime || statusData?.clock_out_time || null);

                    // Check if user has clocked out today
                    const today = new Date().toDateString();
                    const clockOutDate = statusData?.clockOutTime || statusData?.clock_out_time;
                    if (clockOutDate && new Date(clockOutDate).toDateString() === today) {
                        setHasClockedOutToday(true);
                    } else {
                        setHasClockedOutToday(false);
                    }

                    console.log(`[Dashboard] Set clocked in: ${statusData.isClockedIn}, time: ${statusData?.clockInTime || statusData?.clock_in_time}`);
                } else {
                    console.log("[Dashboard] isClockedIn not found in response, defaulting to false");
                    setIsClockedIn(false);
                    setClockInTime(null);
                    setClockOutTime(null);
                    setHasClockedOutToday(false);
                }
            } catch (e: any) {
                console.log("[Dashboard] Status fetch failed:", e?.message, e?.response?.data);
                // Don't logout on attendance status failure, just assume not clocked in
                setIsClockedIn(false);
                setClockInTime(null);
                setClockOutTime(null);
                setHasClockedOutToday(false);
            }

            // 2.5. Load All Branches for location validation (with caching)
            await loadBranches();

            // 3. Load Personal Metrics (Only for CEO/ME_QC/ADMIN - not for GENERAL_STAFF or DEPARTMENT_HEAD)
            if (isSuperAdmin) {
                try {
                    const metricsRes = await getMyAttendanceMetrics({ period: '30' }) as any;
                    const metricsData = metricsRes?.data?.data?.summary;
                    if (metricsData) {
                        setMetrics(metricsData);
                    }
                } catch (e) {
                    console.log("Metrics fetch failed", e);
                }
            }

            // 4. Load Staff Attendance (if manager)
            // Use the bId resolved from user data if available, else state
            const targetBranchId = bId || userBranchId;
            const managerRoles = ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'];

            if (userRole && managerRoles.includes(userRole)) {
                try {
                    setLoadingStaffData(true);
                    // Fetch for specific branch if not admin/CEO, or if branch is known
                    const response = await getStaffAttendance((isAdmin && !targetBranchId) ? undefined : (targetBranchId || undefined)) as any;

                    const responseBody = response?.data;
                    const records = Array.isArray(responseBody?.data?.records)
                        ? responseBody.data.records
                        : (Array.isArray(responseBody) ? responseBody : []);

                    setStaffAttendance(records);
                } catch (err) {
                    console.warn("Staff attendance fetch failed", err);
                    setStaffAttendance([]);
                } finally {
                    setLoadingStaffData(false);
                }
            }
        } catch (error: any) {
            console.error("Dashboard load error:", error);
            if (error?.response?.status === 401) {
                logout();
            }
        } finally {
            setIsFetching(false);
        }
    }, [userRole, userBranchId, router, isAdmin, logout]);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]); // Only re-fetch if role changes or on mount

    // Check location validity when branches are available (one-time on mount/branch load)
    useEffect(() => {
        if (allBranches.length > 0 && !locationCheckInProgress.current) {
            // Perform initial location check after a short delay to allow GPS to initialize
            const initialCheck = setTimeout(() => {
                checkUserLocationValidity();
            }, 1500);
            return () => clearTimeout(initialCheck);
        }
    }, [allBranches]);


    const getLocation = async () => {
        console.log("[Location] Starting location fetch...");
        try {
            // 1. Check if location services are enabled
            const enabled = await Location.hasServicesEnabledAsync();
            console.log("[Location] Services enabled:", enabled);
            if (!enabled) {
                showAlert(
                    "GPS Required",
                    "Location services are disabled on your device. Please enable GPS in your settings to clock in/out.",
                    "warning",
                    [
                        {
                            text: "Open Settings",
                            style: "default",
                            onPress: () => {
                                if (Platform.OS === 'android') {
                                    Location.enableNetworkProviderAsync().catch((e) => console.log("[Location] Enable provider error:", e));
                                }
                            }
                        },
                        { text: "Cancel", style: "cancel" }
                    ]
                );
                return null;
            }

            // 2. Request permissions
            const { status } = await Location.requestForegroundPermissionsAsync();
            console.log("[Location] Permission status:", status);
            if (status !== 'granted') {
                showAlert(
                    'Permission Denied',
                    'Location access is required for attendance verification. Please check your app permissions.',
                    "error"
                );
                return null;
            }

            // 3. Get CURRENT position only (no cached/last known position)
            // getCurrentPositionAsync always fetches fresh GPS data from device
            let location = null;

            // Try fetching with longer timeout to allow GPS to acquire signal
            const fetchWithTimeout = async (options: Location.LocationOptions, timeoutMs: number = 15000) => {
                return await Promise.race([
                    Location.getCurrentPositionAsync(options),
                    new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout fetching location")), timeoutMs))
                ]) as Location.LocationObject;
            };

            try {
                console.log("[Location] Strategy 1: High Accuracy (15s timeout)...");
                location = await fetchWithTimeout({
                    accuracy: Location.Accuracy.High,
                    timeInterval: 0, // Force immediate fresh reading
                }, 15000);
                console.log("[Location] Strategy 1 Success");
            } catch (highErr: any) {
                console.warn("[Location] Strategy 1 failed:", highErr?.message || highErr);
                try {
                    console.log("[Location] Strategy 2: Balanced Accuracy (15s timeout)...");
                    location = await fetchWithTimeout({
                        accuracy: Location.Accuracy.Balanced,
                        timeInterval: 0, // Force immediate fresh reading
                    }, 15000);
                    console.log("[Location] Strategy 2 Success");
                } catch (balancedErr: any) {
                    console.warn("[Location] Strategy 2 failed:", balancedErr?.message || balancedErr);
                    try {
                        console.log("[Location] Strategy 3: Low Accuracy - Current Position Only (20s timeout)...");
                        location = await fetchWithTimeout({
                            accuracy: Location.Accuracy.Low,
                            timeInterval: 0, // Force immediate fresh reading
                        }, 20000);
                        console.log("[Location] Strategy 3 Success");
                    } catch (lowErr: any) {
                        console.error("[Location] All strategies failed:", lowErr?.message || lowErr);
                        throw new Error("Unable to get current GPS location. Please ensure GPS is enabled and you have a clear view of the sky.");
                    }
                }
            }

            if (!location) {
                throw new Error("Device could not determine current location. Please check your GPS settings.");
            }

            console.log("[Location] Final Coordinates:", location.coords.latitude.toFixed(5), location.coords.longitude.toFixed(5));
            return location;
        } catch (error: any) {
            console.error("[Location] Critical Error:", error);
            showAlert(
                "Position Error",
                "Unable to determine your location. Please ensure your GPS is on and you have a clear view of the sky.\n\n" + (error.message || "Unknown error"),
                "error"
            );
            return null;
        }
    };



    const getDistanceFromLatLonInMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
        const R = 6371; // Radius of the earth in km
        const dLat = deg2rad(lat2 - lat1);
        const dLon = deg2rad(lon2 - lon1);
        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const d = R * c; // Distance in km
        return d * 1000; // Distance in meters
    };

    const deg2rad = (deg: number) => {
        return deg * (Math.PI / 180);
    };

    const checkUserLocationValidity = async () => {
        // Prevent multiple simultaneous checks
        if (locationCheckInProgress.current) {
            console.log("[Location Check] Already in progress, skipping...");
            return;
        }

        if (!allBranches || allBranches.length === 0) {
            console.log("[Location Check] No branches available for validation");
            setIsAtValidLocation(null);
            setLocationError("No branch data available");
            return;
        }

        try {
            locationCheckInProgress.current = true;
            setIsCheckingLocation(true);
            setIsAtValidLocation(null); // Set to checking state
            setLocationError(null);

            const location = await getLocation();
            if (!location) {
                setIsAtValidLocation(false);
                setValidBranch(null);
                setLocationError("Could not determine location");
                return;
            }

            console.log(`[Location Check] User coordinates: ${location.coords.latitude.toFixed(5)}, ${location.coords.longitude.toFixed(5)}`);
            console.log(`[Location Check] Checking against ${allBranches.length} branches...`);

            // Check against ALL branches
            let foundValidBranch = null;
            let minDistance = Infinity;
            let closestBranch = null;
            let closestDistance = Infinity;

            for (const branch of allBranches) {
                // Ensure we have valid GPS coordinates (already normalized as numbers)
                const branchLat = typeof branch.gps_lat === 'number' ? branch.gps_lat : parseFloat(String(branch.gps_lat));
                const branchLong = typeof branch.gps_long === 'number' ? branch.gps_long : parseFloat(String(branch.gps_long));

                if (isNaN(branchLat) || isNaN(branchLong) || branchLat === 0 || branchLong === 0) {
                    console.log(`[Location Check] Skipping branch ${branch.name}: Invalid GPS (${branch.gps_lat}, ${branch.gps_long})`);
                    continue;
                }

                const distance = getDistanceFromLatLonInMeters(
                    location.coords.latitude,
                    location.coords.longitude,
                    branchLat,
                    branchLong
                );

                // Use the radius from the backend, but ensure it's at least 200 meters
                // to account for GPS inaccuracies, especially indoors and GPS drift.
                const backendRadius = typeof branch.radius_meters === 'number' ? branch.radius_meters : 200;
                const allowedRadius = Math.max(backendRadius, 200);

                console.log(`[Location Check] Branch: ${branch.name}, Distance: ${Math.round(distance)}m, Allowed: ${allowedRadius}m`);

                // Track closest branch for debugging
                if (distance < closestDistance) {
                    closestDistance = distance;
                    closestBranch = branch;
                }

                if (distance <= allowedRadius && distance < minDistance) {
                    minDistance = distance;
                    foundValidBranch = branch;
                }
            }

            const isValid = foundValidBranch !== null;
            setIsAtValidLocation(isValid);
            setValidBranch(foundValidBranch);

            if (foundValidBranch) {
                console.log(`[Location Check] ✅ Valid at branch: ${foundValidBranch.name}, Distance: ${Math.round(minDistance)}m`);
            } else {
                const errorMsg = closestBranch
                    ? `Closest branch: ${closestBranch.name} (${Math.round(closestDistance)}m away, needs to be within ${closestBranch.radius_meters || 100}m)`
                    : "No branches with valid GPS coordinates found";
                console.log(`[Location Check]  Not within any branch premises. ${errorMsg}`);
                setLocationError(errorMsg);
            }
        } catch (error: any) {
            console.error("[Location Check] Error:", error?.message || error);
            setIsAtValidLocation(false);
            setValidBranch(null);
            setLocationError(error?.message || "Location check failed");
        } finally {
            locationCheckInProgress.current = false;
            setIsCheckingLocation(false);
        }
    };


    const handleAttendanceAction = async () => {
        console.log("[Attendance] Action started. isClockedIn:", isClockedIn);

        // First check if user is at a valid location
        if (isAtValidLocation === false) {
            setLocationCheckModalVisible(true);
            return;
        }

        // If location validity is still being checked, show loading
        if (isAtValidLocation === null) {
            showAlert("Checking Location", "Please wait while we verify your location...", "info");
            return;
        }

        setActionLoading(true);
        try {
            const location = await getLocation();
            if (!location) {
                console.warn("[Attendance] Aborted: No location available");
                setActionLoading(false);
                return;
            }

            // Double-check geofencing against all branches (in case location changed)
            if (allBranches.length > 0) {
                let foundValidBranch = null;
                let minDistance = Infinity;

                for (const branch of allBranches) {
                    if (!branch.gps_lat || !branch.gps_long) continue;

                    const distance = getDistanceFromLatLonInMeters(
                        location.coords.latitude,
                        location.coords.longitude,
                        parseFloat(branch.gps_lat),
                        parseFloat(branch.gps_long)
                    );

                    // Ensure a minimum radius of 200m to account for GPS drift
                    const backendRadius = typeof branch.radius_meters === 'number' ? branch.radius_meters : 200;
                    const allowedRadius = Math.max(backendRadius, 200);

                    if (distance <= allowedRadius && distance < minDistance) {
                        minDistance = distance;
                        foundValidBranch = branch;
                    }
                }

                if (!foundValidBranch) {
                    console.warn("[Attendance] Geofencing failed on final check - not within any branch");
                    setIsAtValidLocation(false);
                    setValidBranch(null);
                    setLocationCheckModalVisible(true);
                    setActionLoading(false);
                    return;
                }

                setValidBranch(foundValidBranch);
                console.log(`[Attendance] Final geofencing check: Valid at ${foundValidBranch.name}, Distance: ${Math.round(minDistance)}m`);
            } else {
                console.log("[Attendance] No branches available for geofencing check");
                showAlert(
                    "Location Verification Skipped",
                    "Branch location data is not configured. Contact your administrator.",
                    "warning",
                    [{ text: "Continue", style: "default" }]
                );
            }

            if (isClockedIn) {
                // Clock Out Logic
                showAlert(
                    "Confirm Clock Out",
                    "End your shift for today?",
                    "confirm",
                    [
                        { text: "Cancel", style: "cancel" },
                        {
                            text: "Confirm",
                            style: "destructive",
                            onPress: async () => {
                                console.log("[Attendance] Clock-out confirmed");
                                setActionLoading(true);
                                try {
                                    const response = await clockOut({ latitude: location.coords.latitude, longitude: location.coords.longitude }) as any;
                                    console.log("[Attendance] Clock-out API response:", JSON.stringify(response?.data, null, 2));

                                    setIsClockedIn(false);
                                    setClockInTime(null);
                                    setHasClockedOutToday(true);
                                    setClockOutTime(new Date().toISOString());

                                    const responseData = response?.data;
                                    if (!responseData) {
                                        throw new Error("Invalid response from server");
                                    }


                                    // let detailedMessage = message;
                                    // if (branch?.name) {
                                    //     detailedMessage += `\n\n📍 Location: ${branch.name}`;
                                    //     if (branch.address) detailedMessage += `\n📫 ${branch.address}`;
                                    // }
                                    // if (attendance?.hours_worked !== null && attendance?.hours_worked !== undefined) {
                                    //     detailedMessage += `\n⏱️ Hours Worked: ${attendance.hours_worked}`;
                                    // } else if (data?.start && data?.end) {
                                    //     // Fallback to old format if needed
                                    //     const summary = calculateWorkSummary(data.start, data.end);
                                    //     setWorkSummary(summary);
                                    //     detailedMessage += `\n⏱️ Hours Worked: ${summary.hoursWorked}.${Math.round(summary.minutesWorked / 6)}`; // Convert to decimal
                                    // }

                                    showAlert("Clock Out Successful", "success");
                                } catch (err: any) {
                                    console.error("[Attendance] Clock-out API error:", err?.response?.data || err.message);
                                    const errorMsg = err?.response?.data?.message || "Failed to clock out.";
                                    showAlert("Clock Out Failed", errorMsg, "error");
                                } finally {
                                    setActionLoading(false);
                                }
                            }
                        }
                    ]
                );
            } else {
                // Clock In Logic
                console.log("[Attendance] Attempting Clock-in API call...");
                try {
                    const response = await clockIn({ latitude: location.coords.latitude, longitude: location.coords.longitude }) as any;
                    console.log("[Attendance] Clock-in API response:", JSON.stringify(response?.data, null, 2));

                    const responseData = response?.data;
                    if (!responseData) {
                        throw new Error("Invalid response from server");
                    }

                    // Handle different response structures
                    const attendance = responseData?.data?.attendance || responseData?.attendance;

                    if (!attendance) {
                        throw new Error("Attendance data not found in response");
                    }

                    setIsClockedIn(true);
                    setHasClockedOutToday(false);
                    setClockInTime(attendance.clock_in_time || attendance.clockIn || new Date().toISOString());
                    setClockOutTime(null);


                    showAlert("✅ Clock In Successful", "success");
                } catch (err: any) {
                    console.error("[Attendance] Clock-in API error:", err?.response?.data || err.message);
                    const errorMsg = err?.response?.data?.message || err.message || "Failed to clock in.";
                    showAlert(" Clock In Failed", errorMsg, "error");
                }
            }
        } catch (error: any) {
            console.error("[Attendance] Unexpected failure:", error);
            showAlert(" Error", error.message || "Operation failed.", "error");
        } finally {
            setActionLoading(false);
        }
    };

    const handleLogout = () => {
        showAlert(
            "Logout",
            "Are you sure you want to logout?",
            "confirm",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Logout",
                    style: "destructive",
                    onPress: () => logout()
                }
            ]
        );
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'right', 'left']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            <View style={[styles.header, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <View style={styles.headerLeft}>
                    <TouchableOpacity
                        style={[styles.menuButton, { backgroundColor: colors.background }]}
                        onPress={() => setIsDrawerOpen(true)}
                    >
                        <Ionicons name="menu-outline" size={24} color={colors.text} />
                    </TouchableOpacity>
                    <View style={styles.headerTextContainer}>
                        <Text style={[styles.headerTitle, { color: colors.text }]}>Home</Text>
                        <Text style={[styles.headerSubtitle, { color: colors.textSecondary }]}>{formatDate(currentTime)}</Text>
                    </View>
                </View>
                <TouchableOpacity style={styles.headerRight} onPress={() => setIsDrawerOpen(true)}>
                    <View style={[styles.miniAvatar, { backgroundColor: colors.primary }]}>
                        {userProfilePic ? (
                            <AuthenticatedImage uri={userProfilePic} style={{ width: 32, height: 32, borderRadius: 16 }} />
                        ) : (
                            <Text style={styles.miniAvatarText}>{userName.charAt(0)}</Text>
                        )}
                    </View>
                </TouchableOpacity>
            </View>

            {/* Sidebar Drawer Modal */}
            <Modal
                visible={isDrawerOpen}
                animationType="fade"
                transparent={true}
                statusBarTranslucent={true}
                onRequestClose={() => setIsDrawerOpen(false)}
            >
                <View style={styles.drawerOverlay}>
                    <View style={[styles.drawerContent, { backgroundColor: colors.card }]}>
                        <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom', 'left']}>
                            {/* Drawer Header - User Info */}
                            <View style={[styles.drawerHeader, { borderBottomColor: colors.border }]}>
                                <View style={[styles.largeAvatar, { backgroundColor: colors.primary }]}>
                                    {userProfilePic ? (
                                        <AuthenticatedImage uri={userProfilePic} style={{ width: 60, height: 60, borderRadius: 30 }} />
                                    ) : (
                                        <Text style={styles.largeAvatarText}>{userName.charAt(0)}</Text>
                                    )}
                                </View>
                                <View style={styles.drawerUserText}>
                                    <Text style={[styles.drawerUserName, { color: colors.text }]}>{userName}</Text>
                                    <Text style={styles.drawerUserRole}>{userRole === 'DEPARTMENT_HEAD' ? 'Department Head' : userRole || "Employee"}</Text>
                                    {/* {userId && (
                                        <Text style={[styles.drawerUserId, { color: colors.textSecondary }]}>ID: {userId}</Text>
                                    )} */}
                                </View>
                            </View>

                            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.drawerScrollable}>
                                <Text style={styles.drawerSectionHeader}>QUICK ACCESS</Text>

                                {/* Quick Access Items */}
                                <View style={styles.drawerList}>
                                    {userRole && ['CEO', 'ME_QC', 'ADMIN', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                                        <TouchableOpacity
                                            style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                            onPress={() => { setIsDrawerOpen(false); router.push("/manage-tickets"); }}
                                        >
                                            <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                <MaterialCommunityIcons name="ticket-confirmation-outline" size={20} color={colors.textSecondary} />
                                            </View>
                                            <Text style={[styles.drawerItemText, { color: colors.text }]}>Ticket Management</Text>
                                        </TouchableOpacity>
                                    )}

                                    {userRole && ['CEO', 'ME_QC'].includes(userRole) && (
                                        <TouchableOpacity
                                            style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                            onPress={() => { setIsDrawerOpen(false); router.push("/manage-attendance"); }}
                                        >
                                            <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                <MaterialCommunityIcons name="clock-check-outline" size={20} color={colors.textSecondary} />
                                            </View>
                                            <Text style={[styles.drawerItemText, { color: colors.text }]}>Attendance Mgmt</Text>
                                        </TouchableOpacity>
                                    )}

                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/manage-messages"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <MaterialCommunityIcons name="message-text-outline" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Messages</Text>
                                        <View style={styles.badgeMini}>
                                            <Text style={styles.badgeMiniText}>1</Text>
                                        </View>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/leave-request"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <MaterialCommunityIcons name="calendar-clock" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Permissions</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/my-reports"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <MaterialCommunityIcons name="chart-areaspline" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Attendance Reports</Text>
                                    </TouchableOpacity>


                                    {userRole && ['ME_QC', 'DEPARTMENT_HEAD', 'ADMIN', 'GENERAL_STAFF', 'CORPER', 'INTERN'].includes(userRole) && (
                                        <TouchableOpacity
                                            style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                            onPress={() => { setIsDrawerOpen(false); router.push("/daily-appraisal"); }}
                                        >
                                            <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                <MaterialCommunityIcons name="clipboard-edit-outline" size={20} color={colors.textSecondary} />
                                            </View>
                                            <Text style={[styles.drawerItemText, { color: colors.text }]}>Daily Appraisal</Text>
                                        </TouchableOpacity>

                                    )}

                                    {userRole && ['ME_QC', 'DEPARTMENT_HEAD', 'ADMIN', 'GENERAL_STAFF', 'CORPER', 'INTERN'].includes(userRole) && (
                                        <TouchableOpacity
                                            style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                            onPress={() => { setIsDrawerOpen(false); router.push("/manage-appraisals"); }}
                                        >
                                            <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                <MaterialCommunityIcons name="file-document-outline" size={20} color={colors.textSecondary} />
                                            </View>
                                            <Text style={[styles.drawerItemText, { color: colors.text }]}>Appraisal History</Text>
                                        </TouchableOpacity>

                                    )}



                                    <TouchableOpacity
                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                        onPress={() => { setIsDrawerOpen(false); router.push("/(tabs)/Account"); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                            <Ionicons name="person-circle-outline" size={20} color={colors.textSecondary} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>My Profile</Text>
                                    </TouchableOpacity>

                                    <View style={[styles.drawerItem, { borderBottomColor: colors.border }]}>
                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f0f0f0' }]}>
                                            <Ionicons name={actualTheme === 'dark' ? "moon" : "sunny"} size={20} color={actualTheme === 'dark' ? "#fff" : "#ff9500"} />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Dark Mode</Text>
                                        <Switch
                                            trackColor={{ false: "#767577", true: "#008751" }}
                                            thumbColor={"#f4f3f4"}
                                            ios_backgroundColor="#3e3e3e"
                                            onValueChange={(val) => setTheme(val ? 'dark' : 'light')}
                                            value={actualTheme === 'dark'}
                                        />
                                    </View>
                                </View>

                                {(isAdmin || isManager) && (
                                    <>
                                        <Text style={styles.drawerSectionHeader}>MANAGEMENT</Text>
                                        <View style={styles.drawerList}>
                                            {isManager && (
                                                <TouchableOpacity
                                                    style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                    onPress={() => { setIsDrawerOpen(false); router.push("/manage-leaves"); }}
                                                >
                                                    <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                        <MaterialCommunityIcons name="calendar-check" size={20} color="#008751" />
                                                    </View>
                                                    <Text style={[styles.drawerItemText, { color: '#008751', fontWeight: '600' }]}>Manage Permissions</Text>
                                                </TouchableOpacity>
                                            )}

                                            {isAdmin && (
                                                <>
                                                    <TouchableOpacity
                                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                        onPress={() => { setIsDrawerOpen(false); router.push("/manage-departments"); }}
                                                    >
                                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                            <MaterialCommunityIcons name="domain" size={20} color={colors.textSecondary} />
                                                        </View>
                                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Department Control</Text>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                        onPress={() => { setIsDrawerOpen(false); router.push("/manage-branches"); }}
                                                    >
                                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                            <MaterialCommunityIcons name="office-building" size={20} color={colors.textSecondary} />
                                                        </View>
                                                        <Text style={[styles.drawerItemText, { color: colors.text }]}>Branch Management</Text>
                                                    </TouchableOpacity>

                                                    <TouchableOpacity
                                                        style={[styles.drawerItem, { borderBottomColor: colors.border }]}
                                                        onPress={() => { setIsDrawerOpen(false); router.push("/manage-appraisals"); }}
                                                    >
                                                        <View style={[styles.drawerIconBox, { backgroundColor: actualTheme === 'dark' ? '#333' : '#f3f4f6' }]}>
                                                            <MaterialCommunityIcons name="chart-bar" size={20} color={colors.primary} />
                                                        </View>
                                                        <Text style={[styles.drawerItemText, { color: colors.primary, fontWeight: '600' }]}>Staff Monthly Reports</Text>
                                                    </TouchableOpacity>
                                                </>
                                            )}
                                        </View>
                                    </>
                                )}

                                <Text style={styles.drawerSectionHeader}>SYSTEM</Text>
                                <View style={styles.drawerList}>
                                    <TouchableOpacity
                                        style={styles.drawerItem}
                                        onPress={() => { setIsDrawerOpen(false); handleLogout(); }}
                                    >
                                        <View style={[styles.drawerIconBox, { backgroundColor: '#fee2e2' }]}>
                                            <Ionicons name="log-out-outline" size={20} color="#dc2626" />
                                        </View>
                                        <Text style={[styles.drawerItemText, { color: '#dc2626' }]}>Logout</Text>
                                    </TouchableOpacity>
                                </View>
                            </ScrollView>

                            <View style={[styles.drawerFooter, { borderTopColor: colors.border }]}>
                                <Text style={[styles.footerVersion, { color: colors.textSecondary }]}>URNI Workplace v1.2.0</Text>
                            </View>
                        </SafeAreaView>
                    </View>
                    <TouchableOpacity
                        style={styles.drawerCloseArea}
                        activeOpacity={1}
                        onPress={() => setIsDrawerOpen(false)}
                    />
                </View>
            </Modal >

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                refreshControl={undefined} // Add refresh control if needed
            >

                {/* Attendance Section - For Staff and Department Heads (CEO exempted) */}
                {userRole && ['GENERAL_STAFF', 'ADMIN', 'DEPARTMENT_HEAD', 'HOD', 'ME_QC', 'CORPER', 'INTERN'].includes(userRole) && (
                    <View style={styles.sectionContainer}>
                        <View style={styles.attendanceHeaderRow}>
                            <View>
                                <Text style={styles.sectionHeader}>ATTENDANCE</Text>
                                <Text style={[styles.sectionSubheader, { color: colors.textSecondary }]}>Track your work hours</Text>
                            </View>
                            {!hasClockedOutToday && (
                                <TouchableOpacity
                                    onPress={checkUserLocationValidity}
                                    disabled={isCheckingLocation}
                                    activeOpacity={0.7}
                                    style={[
                                        styles.locationBadge,
                                        {
                                            backgroundColor: isCheckingLocation
                                                ? (actualTheme === 'dark' ? '#374151' : '#f3f4f6')
                                                : isAtValidLocation
                                                    ? (actualTheme === 'dark' ? '#064e3b' : '#d1fae5')
                                                    : isAtValidLocation === null
                                                        ? (actualTheme === 'dark' ? '#374151' : '#f3f4f6')
                                                        : (actualTheme === 'dark' ? '#7f1d1d' : '#fee2e2')
                                        }
                                    ]}
                                >
                                    {isCheckingLocation ? (
                                        <>
                                            <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 4 }} />
                                            <Text style={[styles.locationBadgeText, { color: colors.textSecondary }]}>
                                                Checking...
                                            </Text>
                                        </>
                                    ) : (
                                        <>
                                            <Ionicons
                                                name={isAtValidLocation ? "location" : isAtValidLocation === null ? "location-outline" : "location-outline"}
                                                size={14}
                                                color={
                                                    isAtValidLocation
                                                        ? (actualTheme === 'dark' ? '#6ee7b7' : "#047857")
                                                        : isAtValidLocation === null
                                                            ? colors.textSecondary
                                                            : (actualTheme === 'dark' ? '#fca5a5' : "#b91c1c")
                                                }
                                                style={{ marginRight: 4 }}
                                            />
                                            <Text style={[
                                                styles.locationBadgeText,
                                                {
                                                    color: isAtValidLocation
                                                        ? (actualTheme === 'dark' ? '#6ee7b7' : "#047857")
                                                        : isAtValidLocation === null
                                                            ? colors.textSecondary
                                                            : (actualTheme === 'dark' ? '#fca5a5' : "#b91c1c")
                                                }
                                            ]}>
                                                {isAtValidLocation
                                                    ? (validBranch ? `At ${validBranch.name}` : "At Location")
                                                    : isAtValidLocation === null
                                                        ? "Tap to Check"
                                                        : "Out of Range"}
                                            </Text>
                                            <Ionicons
                                                name="refresh-outline"
                                                size={12}
                                                color={colors.textSecondary}
                                                style={{ marginLeft: 4 }}
                                            />
                                        </>
                                    )}
                                </TouchableOpacity>
                            )}
                        </View>
                        {/* Self Attendance Section - Hidden for CEO */}
                        {userRole !== 'CEO' && (
                            <>
                                <View style={[styles.attendanceCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    {isFetching ? (
                                        <View style={styles.loadingContainer}>
                                            <ActivityIndicator size="large" color={colors.primary} />
                                            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Updating status...</Text>
                                        </View>
                                    ) : (
                                        <View style={styles.attendanceMainContent}>
                                            <View style={styles.timeGroup}>
                                                <Text style={[styles.timeDisplay, { color: actualTheme === 'dark' ? '#e5e7eb' : '#374151' }]}>{formatTime(currentTime)}</Text>
                                            </View>
                                        </View>
                                    )}
                                </View>

                                {/* Standalone Nonagon Action Section */}
                                {!isFetching && (
                                    <View style={styles.attendanceActionSection}>
                                        <TouchableOpacity
                                            disabled={actionLoading || hasClockedOutToday || (!isAtValidLocation && !hasClockedOutToday)}
                                            onPress={() => {
                                                if (hasClockedOutToday) {
                                                    showAlert("Already Clocked Out", "You have already clocked out for today.", "info");
                                                    return;
                                                }
                                                if (!isAtValidLocation) {
                                                    setLocationCheckModalVisible(true);
                                                } else {
                                                    handleAttendanceAction();
                                                }
                                            }}
                                            activeOpacity={0.8}
                                            style={styles.nonagonButton}
                                        >
                                            <View style={[styles.hexagonShadow, { shadowColor: hasClockedOutToday ? "#9ca3af" : (isClockedIn ? "#ef4444" : "#10b981") }]}>
                                                <Svg height="170" width="170" viewBox="0 0 100 100">
                                                    <Defs>
                                                        <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                                                            <Stop
                                                                offset="0"
                                                                stopColor={hasClockedOutToday ? "#d1d5db" : (isClockedIn ? "#f87171" : "#34d399")}
                                                                stopOpacity="1"
                                                            />
                                                            <Stop
                                                                offset="1"
                                                                stopColor={hasClockedOutToday ? "#9ca3af" : (isClockedIn ? "#dc2626" : "#059669")}
                                                                stopOpacity="1"
                                                            />
                                                        </LinearGradient>
                                                    </Defs>
                                                    {/* Nonagon points */}
                                                    <Polygon
                                                        points="50,5 79,16 94,42 89,73 65,92 35,92 11,73 6,42 21,16"
                                                        fill="url(#grad)"
                                                        stroke="rgba(255,255,255,0.2)"
                                                        strokeWidth="1"
                                                    />
                                                </Svg>
                                                <View style={styles.hexagonIconContainer}>
                                                    {actionLoading ? (
                                                        <ActivityIndicator color="#fff" size="large" />
                                                    ) : (
                                                        <View style={styles.iconCircle}>
                                                            <MaterialCommunityIcons
                                                                name={hasClockedOutToday ? "check-circle-outline" : (isClockedIn ? "gesture-tap" : "gesture-tap")}
                                                                size={52}
                                                                color="#fff"
                                                                style={styles.buttonIconShadow}
                                                            />
                                                        </View>
                                                    )}
                                                </View>
                                            </View>
                                            <Text style={[styles.actionLabel, { color: hasClockedOutToday ? colors.textSecondary : (isClockedIn ? "#ef4444" : "#059669") }]}>
                                                {hasClockedOutToday ? "Completed" : (isClockedIn ? "Clock Out" : "Clock In")}
                                            </Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {/* Shift Info Section - Moved Down */}
                                <View style={{ marginTop: 15 }}>
                                    {hasClockedOutToday && clockOutTime && (
                                        <View style={[styles.shiftInfoCard, { backgroundColor: actualTheme === 'dark' ? '#1f2937' : '#f9fafb', borderColor: actualTheme === 'dark' ? '#6b7280' : '#d1d5db' }]}>
                                            <View style={styles.shiftInfoContent}>
                                                {clockInTime && (
                                                    <View style={styles.shiftInfoRow}>
                                                        <Text style={[styles.shiftInfoLabel, { color: colors.textSecondary }]}>Clocked in at:</Text>
                                                        <Text style={[styles.shiftInfoValue, { color: colors.text }]}>{formatTime(new Date(clockInTime))}</Text>
                                                    </View>
                                                )}
                                                <View style={styles.shiftInfoRow}>
                                                    <Text style={[styles.shiftInfoLabel, { color: colors.textSecondary }]}>Clocked out at:</Text>
                                                    <Text style={[styles.shiftInfoValue, { color: colors.text }]}>{formatTime(new Date(clockOutTime))}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    )}

                                    {isClockedIn && clockInTime && !hasClockedOutToday && (
                                        <View style={[styles.shiftInfoCard, { backgroundColor: actualTheme === 'dark' ? '#064e3b' : '#f0fdf4', borderColor: actualTheme === 'dark' ? '#10b981' : '#34d399' }]}>
                                            <View style={styles.shiftInfoContent}>
                                                <View style={styles.shiftInfoRow}>
                                                    <Text style={[styles.shiftInfoLabel, { color: colors.textSecondary }]}>Clocked In at:</Text>
                                                    <Text style={[styles.shiftInfoValue, { color: colors.text }]}>{formatTime(new Date(clockInTime))}</Text>
                                                </View>
                                            </View>
                                        </View>
                                    )}
                                </View>
                            </>
                        )}
                    </View>
                )}


                {/* Staff Activity Summary - For Managers & CEO */}
                {
                    userRole && ['CEO', 'ME_QC', 'DEPARTMENT_HEAD', 'HOD'].includes(userRole) && (
                        <View style={styles.sectionContainer}>
                            <Text style={styles.sectionHeader}>
                                {userRole === 'CEO' ? "ORGANIZATION ATTENDANCE REPORT" : "STAFF ACTIVITY SUMMARY"}
                            </Text>

                            {loadingStaffData ? (
                                <View style={styles.loadingContainer}>
                                    <ActivityIndicator size="large" color="#3b82f6" />
                                    <Text style={styles.loadingText}>Loading report...</Text>
                                </View>
                            ) : staffAttendance.length === 0 ? (
                                <View style={styles.emptyContainer}>
                                    <Text style={styles.emptyText}>No attendance records today</Text>
                                </View>
                            ) : (
                                <>
                                    {/* CEO / Super View: Comprehensive List */}
                                    <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border, padding: 0 }]}>
                                        <View style={[styles.activityCardHeader, { padding: 15, paddingBottom: 10 }]}>
                                            <Ionicons name="people-outline" size={20} color={colors.primary} />
                                            <Text style={[styles.activityCardTitle, { color: colors.text }]}>Today&apos;s Attendance</Text>
                                            <View style={[styles.badgeMini, { backgroundColor: colors.primary }]}>
                                                <Text style={styles.badgeMiniText}>{staffAttendance.length}</Text>
                                            </View>
                                        </View>

                                        {/* List Items */}
                                        {staffAttendance.map((staff, idx) => {
                                            // Handle formatting
                                            const cin = staff.clockIn ? new Date(staff.clockIn) : null;
                                            const cout = staff.clockOut ? new Date(staff.clockOut) : null;
                                            const isLate = staff.status === 'LATE';

                                            return (
                                                <TouchableOpacity
                                                    key={idx}
                                                    style={[styles.activityItem, { borderBottomColor: colors.border, paddingHorizontal: 15 }]}
                                                    onPress={() => {
                                                        if (staff.userId) {
                                                            router.push(`/staff-details/${staff.userId}` as any);
                                                        }
                                                    }}
                                                >
                                                    <View style={styles.staffInfo}>
                                                        <View style={[styles.statusBadgeLate, { backgroundColor: isLate ? '#dc2626' : '#10b981' }]}>
                                                            <Text style={styles.badgeDot}>●</Text>
                                                        </View>
                                                        <View style={styles.staffDetails}>
                                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                                                                <Text style={[styles.staffName, { color: colors.text }]}>{staff.userName || 'Staff'}</Text>
                                                                <Text style={{ fontSize: 10, color: colors.textSecondary }}>{staff.branch || ''}</Text>
                                                            </View>

                                                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                                                                <Text style={styles.staffTime}>
                                                                    In: {cin ? formatTime(cin) : '--:--'}
                                                                </Text>
                                                                {cout && (
                                                                    <Text style={styles.staffTime}>
                                                                        Out: {formatTime(cout)}
                                                                    </Text>
                                                                )}
                                                                {!cout && (
                                                                    <Text style={[styles.staffTime, { color: '#d97706' }]}>Active</Text>
                                                                )}
                                                            </View>

                                                            {isLate && (
                                                                <Text style={styles.lateInfo}>
                                                                    Running Late
                                                                </Text>
                                                            )}
                                                        </View>
                                                    </View>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>

                                    {/* Stats Summary Implementation */}
                                    <View style={[styles.activityCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                        <View style={styles.activityCardHeader}>
                                            <Ionicons name="stats-chart-outline" size={20} color="#3b82f6" />
                                            <Text style={[styles.activityCardTitle, { color: colors.text }]}>Daily Stats</Text>
                                        </View>

                                        <View style={styles.hoursSummary}>
                                            <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                                <Text style={styles.statsLabel}>Total Staff</Text>
                                                <Text style={styles.statsValue}>{staffAttendance.length}</Text>
                                            </View>
                                            <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                                <Text style={styles.statsLabel}>Late</Text>
                                                <Text style={[styles.statsValue, { color: '#dc2626' }]}>
                                                    {staffAttendance.filter(s => s.status === 'LATE').length}
                                                </Text>
                                            </View>
                                            <View style={[styles.statsBox, { backgroundColor: actualTheme === 'dark' ? '#2d2d2d' : '#f9fafb' }]}>
                                                <Text style={styles.statsLabel}>Active</Text>
                                                <Text style={[styles.statsValue, { color: '#059669' }]}>
                                                    {staffAttendance.filter(s => !s.clockOut).length}
                                                </Text>
                                            </View>
                                        </View>
                                    </View>
                                </>
                            )}
                        </View>
                    )
                }

                {/* Metrics Grid - Only visible to CEO/ME_QC/ADMIN */}
                {isAdmin && (
                    <View style={styles.sectionContainer}>
                        <Text style={styles.sectionHeader}>PERFORMANCE METRICS</Text>
                        <View style={styles.gridContainer}>
                            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>{metrics ? metrics.totalDays : '-'}</Text>
                                <Text style={styles.metricLabel}>Days Present</Text>
                                <View style={[styles.indicatorBar, { backgroundColor: '#10b981', width: '80%' }]} />
                            </View>
                            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>{metrics ? metrics.attendanceRate : '-'}</Text>
                                <Text style={styles.metricLabel}>Punctuality</Text>
                                <View style={[styles.indicatorBar, { backgroundColor: '#3b82f6', width: metrics ? metrics.attendanceRate : '0%' }]} />
                            </View>
                            {!userRole || !['CEO', 'ME_QC'].includes(userRole) && (
                                <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                    <Text style={[styles.metricValue, { color: colors.text }]}>{metrics ? metrics.onLeaveDays : '-'}</Text>
                                    <Text style={styles.metricLabel}>Days On Leave</Text>
                                    <View style={[styles.indicatorBar, { backgroundColor: '#f59e0b', width: '40%' }]} />
                                </View>
                            )}

                            <View style={[styles.metricCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                                <Text style={[styles.metricValue, { color: colors.text }]}>0</Text>
                                <Text style={styles.metricLabel}>Pending Issues</Text>
                                <View style={[styles.indicatorBar, { backgroundColor: '#ef4444', width: '5%' }]} />
                            </View>
                        </View>
                    </View>
                )}
                {/* Content Sections continue here... */}

            </ScrollView>

            {/* Location Check Modal */}
            <Modal
                visible={locationCheckModalVisible}
                transparent={true}
                statusBarTranslucent={true}
                animationType="fade"
                onRequestClose={() => setLocationCheckModalVisible(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
                        <View style={styles.modalHeader}>
                            <Ionicons name="location-outline" size={24} color="#ef4444" />
                            <Text style={[styles.modalTitle, { color: colors.text }]}>Location Required</Text>
                            <TouchableOpacity onPress={() => setLocationCheckModalVisible(false)}>
                                <Ionicons name="close" size={24} color={colors.textSecondary} />
                            </TouchableOpacity>
                        </View>
                        <Text style={[styles.modalMessage, { color: colors.text }]}>
                            You must be within the premises of any URNI branch to clock in/out.
                        </Text>
                        {locationError && (
                            <View style={[styles.locationErrorBox, { backgroundColor: actualTheme === 'dark' ? '#7f1d1d' : '#fef2f2', borderColor: actualTheme === 'dark' ? '#ef4444' : '#fecaca' }]}>
                                <Ionicons name="information-circle-outline" size={16} color="#ef4444" style={{ marginRight: 6 }} />
                                <Text style={[styles.locationErrorText, { color: '#ef4444' }]} numberOfLines={3}>
                                    {locationError}
                                </Text>
                            </View>
                        )}
                        <View style={styles.modalActions}>
                            <TouchableOpacity
                                style={[styles.modalBtn, { backgroundColor: colors.primary, flex: 1, marginRight: 8 }]}
                                onPress={() => {
                                    setLocationCheckModalVisible(false);
                                    checkUserLocationValidity();
                                }}
                            >
                                <Ionicons name="refresh-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                                <Text style={[styles.modalBtnText, { color: '#fff' }]}>Retry Location</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalBtn, styles.modalCancelBtn, { backgroundColor: colors.background }]}
                                onPress={() => setLocationCheckModalVisible(false)}
                            >
                                <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>Close</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Custom Alert */}
            <CustomAlert
                visible={alertConfig.visible}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                buttons={alertConfig.buttons}
                onClose={hideAlert}
            />
        </SafeAreaView >
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f4f6f8", // Light gray corporate background
    },
    header: {
        backgroundColor: "#fff",
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'ios' ? 8 : 12,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: "#e1e4e8",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1f2937",
    },
    headerSubtitle: {
        fontSize: 11,
        color: "#6b7280",
        marginTop: 1,
        fontWeight: "500",
    },
    headerLeft: {
        flexDirection: "row",
        alignItems: "center",
    },
    headerTextContainer: {
        marginLeft: 12,
    },
    menuButton: {
        width: 40,
        height: 40,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1,
        borderColor: "#f3f4f6",
    },
    headerRight: {
        flexDirection: "row",
        alignItems: "center",
    },
    miniAvatar: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: "#008751",
        justifyContent: "center",
        alignItems: "center",
    },
    miniAvatarText: {
        color: "#fff",
        fontSize: 14,
        fontWeight: "600",
    },
    userIdText: {
        fontSize: 10,
        color: "#9ca3af",
        marginTop: 2,
        fontFamily: "monospace",
    },
    userInfo: {
        flexDirection: "row",
        alignItems: "center",
    },
    userTextContainer: {
        alignItems: "flex-end",
        marginRight: 10,
    },
    userName: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1f2937",
    },
    userRole: {
        fontSize: 11,
        color: "#008751",
        fontWeight: "500",
    },
    avatarContainer: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "#008751",
        justifyContent: "center",
        alignItems: "center",
    },
    avatarText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "600",
    },
    scrollContent: {
        padding: 20,
    },
    sectionContainer: {
        marginBottom: 25,
    },
    sectionHeader: {
        fontSize: 12,
        fontWeight: "600",
        color: "#6b7280",
        marginBottom: 4,
        letterSpacing: 0.8,
        textTransform: "uppercase",
    },
    attendanceCard: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 24,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    attendanceHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "flex-start",
        marginBottom: 12,
    },
    sectionSubheader: {
        fontSize: 11,
        color: "#6b7280",
        marginTop: 2,
        fontWeight: "400",
    },
    locationBadge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 12,
    },
    locationBadgeText: {
        fontSize: 11,
        fontWeight: "600",
    },
    attendanceMainContent: {
        marginBottom: 10,
    },
    timeGroup: {
        alignItems: 'center',
        paddingVertical: 10,
    },
    attendanceActionSection: {
        alignItems: 'center',
        marginVertical: 25,
    },
    nonagonButton: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    hexagonShadow: {
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.35,
        shadowRadius: 15,
        elevation: 15,
        alignItems: 'center',
        justifyContent: 'center',
    },
    hexagonIconContainer: {
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconCircle: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(255,255,255,0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1.5,
        borderColor: 'rgba(255,255,255,0.4)',
    },
    buttonIconShadow: {
        textShadowColor: 'rgba(0,0,0,0.3)',
        textShadowRadius: 6,
        textShadowOffset: { width: 0, height: 3 },
    },
    actionLabel: {
        marginTop: 15,
        fontSize: 14,
        fontWeight: '700',
        letterSpacing: 0.5,
        textTransform: 'uppercase',
    },
    timeContainer: {
        marginBottom: 8,
    },
    timeWrapper: {
        gap: 12,
    },
    statusIndicator: {
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "center",
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 16,
    },
    statusDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 6,
    },
    statusText: {
        fontSize: 13,
        fontWeight: "600",
        letterSpacing: 0.3,
    },
    attendanceRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    timeDisplay: {
        fontSize: 36,
        fontWeight: "600",
        fontVariant: ["tabular-nums"],
        letterSpacing: 0.5,
    },
    statusLabel: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
    actionButton: {
        paddingVertical: 10,
        paddingHorizontal: 24,
        borderRadius: 6,
        minWidth: 120,
        alignItems: "center",
        justifyContent: "center",
    },

    btnSolidGreen: {
        backgroundColor: "#008751",
    },
    btnOutlineRed: {
        backgroundColor: "transparent",
        borderWidth: 1,
        borderColor: "#dc2626",
    },

    btnDisabledGreen: {
        backgroundColor: "#d1fae5",
        borderWidth: 1,
        borderColor: "#a7f3d0",
    },
    btnDisabledRed: {
        backgroundColor: "#fee2e2",
        borderWidth: 1,
        borderColor: "#fecaca",
    },
    btnDisabled: {
        opacity: 0.6,
    },
    btnLocationDisabled: {
        backgroundColor: "#f3f4f6",
        borderWidth: 1,
        borderColor: "#d1d5db",
        opacity: 0.6,
        shadowOpacity: 0,
        elevation: 0,
    },
    shiftInfoCard: {
        marginTop: 20,
        padding: 18,
        borderRadius: 14,
        borderWidth: 1.5,
    },
    shiftInfoHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 12,
    },
    shiftInfoTitle: {
        fontSize: 14,
        fontWeight: "600",
    },
    shiftInfoContent: {
    },
    shiftInfoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    shiftInfoLabel: {
        fontSize: 13,
        fontWeight: "500",
    },
    shiftInfoValue: {
        fontSize: 13,
        fontWeight: "600",
    },
    loadingContainer: {
        padding: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    loadingText: {
        marginTop: 12,
        fontSize: 13,
        fontWeight: "500",
    },
    btnText: {
        fontSize: 14,
        fontWeight: "600",
    },
    textWhite: {
        color: "#fff",
    },
    textRed: {
        color: "#ef4444",
    },
    textRedSoft: {
        color: "#f87171",
    },
    textGreen: {
        color: "#10b981",
    },
    textGray: {
        color: "#6b7280",
    },
    btnClockedOut: {
        backgroundColor: "#f3f4f6",
        borderWidth: 2,
        borderColor: "#d1d5db",
    },
    btnClockedOutDisabled: {
        opacity: 0.7,
    },
    timeRestrictionContainer: {
        marginTop: 10,
    },
    restrictionAlert: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fef2f2",
        paddingVertical: 8,
        paddingHorizontal: 10,
        borderRadius: 6,
        borderLeftWidth: 3,
        borderLeftColor: "#dc2626",
    },
    restrictionText: {
        fontSize: 12,
        color: "#dc2626",
        marginLeft: 8,
        fontWeight: "500",
    },
    clockInfoContainer: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: "#f3f4f6",
    },
    clockInfoText: {
        fontSize: 13,
        color: "#6b7280",
        marginLeft: 6,
    },
    clockDetailsSection: {
        marginTop: 15,
        paddingTop: 15,
        borderTopWidth: 1,
        borderTopColor: "#f3f4f6",
    },
    workSummaryContainer: {
        marginTop: 12,
        padding: 12,
        backgroundColor: "#f0fdf4",
        borderRadius: 6,
        borderLeftWidth: 4,
        borderLeftColor: "#10b981",
    },
    workSummaryTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#065f46",
        marginBottom: 10,
    },
    completedSummaryContainer: {
        marginTop: 12,
        padding: 12,
        backgroundColor: "#f0f9ff",
        borderRadius: 6,
        borderLeftWidth: 4,
        borderLeftColor: "#3b82f6",
    },
    completedSummaryTitle: {
        fontSize: 13,
        fontWeight: "600",
        color: "#0c4a6e",
        marginBottom: 10,
    },
    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 8,
    },
    summaryItem: {
        flex: 1,
        marginRight: 8,
    },
    summaryLabel: {
        fontSize: 11,
        color: "#6b7280",
        marginBottom: 3,
        fontWeight: "500",
    },
    summaryValue: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1f2937",
    },
    gridContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
    },
    metricCard: {
        width: "48%",
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    metricValue: {
        fontSize: 24,
        fontWeight: "700",
        color: "#1f2937",
    },
    metricLabel: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 4,
        marginBottom: 10,
    },
    indicatorBar: {
        height: 4,
        borderRadius: 2,
    },
    listContainer: {
        backgroundColor: "#fff",
        borderRadius: 8,
        borderWidth: 1,
        borderColor: "#e5e7eb",
        overflow: "hidden",
    },
    listItem: {
        flexDirection: "row",
        alignItems: "center",
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    listIconBox: {
        width: 32,
        height: 32,
        borderRadius: 6,
        backgroundColor: "#f3f4f6",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    listItemText: {
        flex: 1,
        fontSize: 15,
        color: "#374151",
        fontWeight: "500",
    },
    badgeMini: {
        backgroundColor: "#008751",
        width: 18,
        height: 18,
        borderRadius: 9,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 8,
    },
    badgeMiniText: {
        color: "#fff",
        fontSize: 10,
        fontWeight: "bold",
    },
    // Staff Activity Summary Styles
    emptyContainer: {
        justifyContent: "center",
        alignItems: "center",
        paddingVertical: 30,
        backgroundColor: "#f9fafb",
        borderRadius: 8,
    },
    emptyText: {
        color: "#9ca3af",
        fontSize: 14,
    },
    activityCard: {
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 15,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: "#e5e7eb",
    },
    activityCardHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 12,
    },
    activityCardTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#1f2937",
        marginLeft: 8,
        flex: 1,
    },
    badgeRed: {
        backgroundColor: "#fee2e2",
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    badgeText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#dc2626",
    },
    badgeDot: {
        color: "#fff",
        fontSize: 6,
    },
    activityList: {
        marginTop: 10,
    },
    activityItem: {
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    staffInfo: {
        flexDirection: "row",
        alignItems: "flex-start",
    },
    statusBadgeLate: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#dc2626",
        marginRight: 10,
        marginTop: 2,
    },
    staffDetails: {
        flex: 1,
    },
    staffName: {
        fontSize: 13,
        fontWeight: "600",
        color: "#1f2937",
    },
    staffTime: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    lateInfo: {
        fontSize: 12,
        color: "#dc2626",
        fontWeight: "500",
        marginTop: 4,
    },
    noDataText: {
        fontSize: 13,
        color: "#10b981",
        textAlign: "center",
        paddingVertical: 10,
        fontWeight: "500",
    },
    hoursSummary: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 10,
    },
    statsBox: {
        flex: 1,
        backgroundColor: "#f9fafb",
        paddingVertical: 12,
        paddingHorizontal: 10,
        borderRadius: 6,
        marginHorizontal: 4,
        alignItems: "center",
    },
    statsLabel: {
        fontSize: 11,
        color: "#6b7280",
        marginBottom: 4,
        fontWeight: "500",
    },
    statsValue: {
        fontSize: 16,
        fontWeight: "700",
        color: "#3b82f6",
    },
    // Drawer Styles
    drawerOverlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        flexDirection: "row",
    },
    drawerCloseArea: {
        flex: 1,
    },
    drawerContent: {
        width: SCREEN_WIDTH * 0.8,
        height: "100%",
        shadowColor: "#000",
        shadowOffset: { width: 4, height: 0 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 10,
    },
    drawerHeader: {
        padding: 24,
        borderBottomWidth: 1,
        alignItems: "center",
        flexDirection: "row",
    },
    largeAvatar: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: "#008751",
        justifyContent: "center",
        alignItems: "center",
    },
    largeAvatarText: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "700",
    },
    drawerUserText: {
        marginLeft: 16,
        flex: 1,
    },
    drawerUserName: {
        fontSize: 18,
        fontWeight: "700",
    },
    drawerUserRole: {
        fontSize: 13,
        color: "#008751",
        fontWeight: "600",
        marginTop: 2,
    },
    drawerUserId: {
        fontSize: 11,
        marginTop: 4,
        fontFamily: "monospace",
    },
    drawerScrollable: {
        padding: 16,
    },
    drawerSectionHeader: {
        fontSize: 11,
        fontWeight: "700",
        color: "#9ca3af",
        marginTop: 20,
        marginBottom: 12,
        marginLeft: 8,
        letterSpacing: 1,
    },
    drawerList: {
        borderRadius: 12,
        overflow: "hidden",
    },
    drawerItem: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderBottomWidth: 1,
    },
    drawerIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    drawerItemText: {
        flex: 1,
        fontSize: 14,
        fontWeight: "500",
    },
    drawerFooter: {
        padding: 20,
        borderTopWidth: 1,
        alignItems: "center",
    },
    footerVersion: {
        fontSize: 10,
        fontWeight: "500",
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        padding: 25,
    },
    modalContent: {
        borderRadius: 16,
        padding: 0,
        maxHeight: '80%',
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 20,
        paddingBottom: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#e5e7eb',
    },
    modalTitle: {
        flex: 1,
        fontSize: 18,
        fontWeight: '700',
        marginLeft: 12,
    },
    modalMessage: {
        fontSize: 16,
        lineHeight: 24,
        padding: 20,
        paddingTop: 15,
        paddingBottom: 25,
    },
    modalActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        padding: 20,
        paddingTop: 0,
    },
    modalBtn: {
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderRadius: 8,
        minWidth: 80,
        alignItems: 'center',
    },
    modalCancelBtn: {
        borderWidth: 1,
        borderColor: '#d1d5db',
    },
    modalCancelText: {
        fontSize: 14,
        fontWeight: '600',
    },
    modalBtnText: {
        fontSize: 14,
        fontWeight: '600',
    },
    locationErrorBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginHorizontal: 20,
        marginBottom: 15,
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
    },
    locationErrorText: {
        flex: 1,
        fontSize: 13,
        lineHeight: 18,
    },
});
