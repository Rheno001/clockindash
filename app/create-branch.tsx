import CustomAlert, { AlertType } from '@/components/CustomAlert';
import { useTheme } from '@/contexts/ThemeContext';
import { createBranch, getBranches, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Branch {
    id: string;
    name: string;
    location_city: string;
    address: string;
    gps_lat?: string;
    gps_long?: string;
}

export default function CreateBranchScreen() {
    const [loading, setLoading] = useState(false);
    const [branches, setBranches] = useState<Branch[]>([]);
    const [fetchingBranches, setFetchingBranches] = useState(false);
    const [location, setLocation] = useState<{ lat: number, long: number } | null>(null);
    const [addressDetails, setAddressDetails] = useState<{ name: string, city: string, address: string } | null>(null);
    const [locationError, setLocationError] = useState<string | null>(null);
    const router = useRouter();
    const { colors, actualTheme } = useTheme();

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
        const init = async () => {
            // Ensure auth token is set
            const token = await getToken();
            if (token) {
                setAuthToken(token);
                getCurrentLocation();
                fetchBranches();
            } else {
                triggerAlert("Authentication Required", "Please login to continue.", "error", [
                    { text: "OK", onPress: () => router.push("/Login") }
                ]);
            }
        };

        init();
    }, []);

    const fetchBranches = async () => {
        setFetchingBranches(true);
        try {
            let data;
            try {
                const res = await getBranches() as { data: any };
                data = res.data;
            } catch (e) { }

            if (!data) {
                const { api } = await import('@/services/api');
                const res = await api.get('/api/branches');
                data = res.data;
            }

            // Handle different response structures (data.data or just data)
            const branchList = Array.isArray(data) ? data : (data?.data || []);
            setBranches(branchList);
        } catch (error: any) {
            console.error("Failed to fetch branches:", error);
            if (error?.response?.status === 401) {
                triggerAlert("Session Expired", "Please login again.", "error", [
                    { text: "OK", onPress: () => router.push("/Login") }
                ]);
            } else if (error?.response?.status === 403) {
                triggerAlert("Permission Denied", "You do not have permission to view branches.", "error");
            }
        } finally {
            setFetchingBranches(false);
        }
    };

    const getCurrentLocation = async () => {
        try {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                setLocationError('Permission to access location was denied');
                triggerAlert("Permission Error", "Location permission is required to create a branch at your current location.", "warning");
                return;
            }

            // On Android, explicitly request high accuracy mode (Google Play Services)
            if (Platform.OS === 'android') {
                try {
                    await Location.enableNetworkProviderAsync();
                } catch (e) {

                }
            }

            const servicesEnabled = await Location.hasServicesEnabledAsync();
            if (!servicesEnabled) {
                setLocationError('Location services are disabled');
                triggerAlert("Location Error", "Please enable location services on your device.", "warning");
                return;
            }

            // Fetch fresh position only (no last known)
            let freshLoc = null;
            const accuracyLevels = [
                Location.Accuracy.Highest,
                Location.Accuracy.High,
            ];

            for (const accuracy of accuracyLevels) {
                try {

                    freshLoc = await Location.getCurrentPositionAsync({
                        accuracy: accuracy,
                        mayShowUserSettingsDialog: true,
                    });
                    if (freshLoc) break;
                } catch (err) {
                    console.warn(`Failed to fetch with accuracy ${accuracy}:`, err);
                }
            }

            if (!freshLoc) {
                throw new Error("Could not fetch fresh location after multiple attempts.");
            }

            setLocation({
                lat: freshLoc.coords.latitude,
                long: freshLoc.coords.longitude
            });
            setLocationError(null);

            // Reverse Geocode fresh location
            await performReverseGeocode(freshLoc.coords.latitude, freshLoc.coords.longitude);

        } catch (error) {
            console.error("Error getting fresh location:", error);
            setLocationError('Failed to get current location');
            triggerAlert(
                "Location Error",
                "Could not fetch your live GPS coordinates. Please ensure GPS is enabled and you're not in a deep indoor area where GPS signals cannot reach.",
                "error"
            );
        }
    };

    const performReverseGeocode = async (latitude: number, longitude: number) => {
        try {
            const reverseGeocoded = await Location.reverseGeocodeAsync({
                latitude: latitude,
                longitude: longitude
            });

            if (reverseGeocoded.length > 0) {
                const details = reverseGeocoded[0];


                const street = details.street || details.name || "Unknown Street";
                const city = details.city || details.subregion || details.region || "Unknown City";

                // Use district/area for the branch name as requested
                const area = details.district || details.subregion || details.city || street;
                const name = `${area} Branch`;

                const address = [details.street, details.name, details.district, details.city].filter(Boolean).join(", ");

                setAddressDetails({
                    name: name,
                    city: city,
                    address: address
                });
            }
        } catch (geoError) {
            console.error("Reverse geocoding failed:", geoError);
        }
    };

    const handleCreateBranch = async () => {
        if (!location) {
            triggerAlert("Location Missing", "Please wait for GPS location to be detected.", "warning");
            getCurrentLocation();
            return;
        }

        setLoading(true);
        try {
            const payload = {
                name: addressDetails?.name || "New Branch",
                location_city: addressDetails?.city || "Unknown City",
                address: addressDetails?.address || "Unknown Address",
                gps_lat: location.lat.toString(),
                gps_long: location.long.toString(),
                radius_meters: "50"
            };


            const { data } = await createBranch(payload);


            triggerAlert(
                "🎉 Success!",
                `Branch "${payload.name}" created successfully!`,
                "success",
                [{ text: "OK" }]
            );

            // Refresh list
            fetchBranches();

        } catch (error: any) {
            console.error("Failed to create branch:", error?.response?.data || error);
            const errorMessage = error?.response?.data?.message || "";

            if (error?.response?.status === 401) {
                triggerAlert("Session Expired", "Please login again.", "error", [
                    { text: "OK", onPress: () => router.push("/Login") }
                ]);
                return;
            }

            if (error?.response?.status === 403) {
                triggerAlert("Permission Denied", "You do not have permission to create a branch. Only admins can perform this action.", "error", [
                    { text: "OK" }
                ]);
                return;
            }

            // Check if error indicates branch already exists
            if (errorMessage.toLowerCase().includes("exist") || errorMessage.toLowerCase().includes("already")) {
                triggerAlert(
                    "⚠️ Branch Exists",
                    "Branch is already created",
                    "warning",
                    [{ text: "OK" }]
                );
            } else {
                triggerAlert(
                    "❌ Creation Failed",
                    errorMessage || "Failed to create branch. Please try again.",
                    "error",
                    [{ text: "OK" }]
                );
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
            <StatusBar
                barStyle={actualTheme === 'dark' ? "light-content" : "dark-content"}
                backgroundColor="transparent"
                translucent={true}
            />
            {/* Header */}
            <View style={[styles.pageHeader, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
                    <Ionicons name="arrow-back" size={24} color={colors.text} />
                </TouchableOpacity>
                <Text style={[styles.headerTitleText, { color: colors.text }]}>Create Branch</Text>
                <View style={{ width: 40 }} />
            </View>

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl refreshing={fetchingBranches} onRefresh={fetchBranches} colors={[colors.primary]} tintColor={colors.primary} />
                }
            >
                <Text style={[styles.title, { color: colors.primary }]}>Using GPS Location</Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Detection is automatic</Text>

                <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.border }]}>
                    {addressDetails ? (
                        <>
                            <Text style={[styles.label, { color: colors.text }]}><Text style={[styles.bold, { color: colors.text }]}>Name:</Text> {addressDetails.name}</Text>
                            <Text style={[styles.label, { color: colors.text }]}><Text style={[styles.bold, { color: colors.text }]}>City:</Text> {addressDetails.city}</Text>
                            <Text style={[styles.label, { color: colors.text }]}><Text style={[styles.bold, { color: colors.text }]}>Address:</Text> {addressDetails.address}</Text>
                        </>
                    ) : (
                        <View style={styles.loadingLocation}>
                            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Fetching address details...</Text>
                        </View>
                    )}

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />

                    <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>GPS Coordinates</Text>
                    {location ? (
                        <>
                            <Text style={[styles.gpsText, { color: colors.primary }]}>Latitude: {location.lat}</Text>
                            <Text style={[styles.gpsText, { color: colors.primary }]}>Longitude: {location.long}</Text>
                            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
                                <Ionicons name="checkmark-circle" size={16} color="#fff" />
                                <Text style={styles.badgeText}>Live Location Detected</Text>
                            </View>
                        </>
                    ) : (
                        <View style={styles.loadingLocation}>
                            <ActivityIndicator size="small" color={colors.primary} />
                            <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Detecting location...</Text>
                            {locationError && <Text style={[styles.errorText, { color: colors.error }]}>{locationError}</Text>}
                            <TouchableOpacity onPress={getCurrentLocation} style={styles.retryBtn}>
                                <Text style={[styles.retryText, { color: colors.primary }]}>Retry</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    <Text style={[styles.label, { color: colors.text }]}><Text style={[styles.bold, { color: colors.text }]}>Radius:</Text> 50m</Text>
                </View>

                <TouchableOpacity
                    style={[styles.button, { backgroundColor: colors.primary }, (!location || loading) && styles.buttonDisabled]}
                    onPress={handleCreateBranch}
                    disabled={loading || !location}
                >
                    {loading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.buttonText}>Create Branch Here</Text>
                    )}
                </TouchableOpacity>

                <View style={styles.listSection}>
                    <Text style={[styles.listTitle, { color: colors.text }]}>Existing Branches ({branches.length})</Text>
                    {fetchingBranches && branches.length === 0 ? (
                        <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} />
                    ) : (
                        branches.map((branch, index) => (
                            <TouchableOpacity
                                key={branch.id || index}
                                style={[styles.branchItem, { backgroundColor: colors.card, shadowColor: colors.border }]}
                                onPress={() => router.push(`/branch/${branch.id}`)}
                            >
                                <View style={[styles.branchIcon, { backgroundColor: colors.primaryBackground }]}>
                                    <Ionicons name="business" size={24} color={colors.primary} />
                                </View>
                                <View style={styles.branchInfo}>
                                    <Text style={[styles.branchName, { color: colors.text }]}>{branch.name}</Text>
                                    <Text style={[styles.branchAddress, { color: colors.textSecondary }]}>{branch.address}, {branch.location_city}</Text>
                                </View>
                                <Ionicons name="chevron-forward" size={20} color={colors.icon} />
                            </TouchableOpacity>
                        ))
                    )}
                    {!fetchingBranches && branches.length === 0 && (
                        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No branches found.</Text>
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
    },
    scrollContent: {
        flexGrow: 1,
        padding: 20,
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        marginTop: 25,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 16,
        textAlign: 'center',
        marginBottom: 30,
    },
    pageHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 15,
        borderBottomWidth: 1,
    },
    backBtn: {
        padding: 4,
    },
    headerTitleText: {
        fontSize: 18,
        fontWeight: 'bold',
    },
    card: {
        padding: 25,
        borderRadius: 16,
        marginBottom: 25,
        elevation: 4,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    label: {
        fontSize: 16,
        marginBottom: 12,
    },
    bold: {
        fontWeight: '700',
    },
    divider: {
        height: 1,
        marginVertical: 15,
    },
    sectionHeader: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 10,
        textTransform: 'uppercase',
    },
    gpsText: {
        fontSize: 18,
        fontFamily: 'monospace',
        marginBottom: 5,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 20,
        marginTop: 10,
    },
    badgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
        marginLeft: 5,
    },
    loadingLocation: {
        alignItems: 'center',
        padding: 10,
    },
    loadingText: {
        marginTop: 10,
    },
    errorText: {
        marginTop: 5,
        fontSize: 12,
    },
    retryBtn: {
        marginTop: 10,
        padding: 8,
    },
    retryText: {
        fontWeight: '600',
    },
    button: {
        padding: 18,
        borderRadius: 14,
        alignItems: 'center',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    buttonDisabled: {
        opacity: 0.6,
        elevation: 0,
    },
    buttonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    listSection: {
        marginTop: 40,
        marginBottom: 20,
    },
    listTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 15,
    },
    branchItem: {
        flexDirection: 'row',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        alignItems: 'center',
        elevation: 2,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    branchIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 15,
    },
    branchInfo: {
        flex: 1,
    },
    branchName: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    branchAddress: {
        fontSize: 14,
        marginTop: 2,
    },
    emptyText: {
        textAlign: 'center',
        marginTop: 20,
        fontStyle: 'italic',
    },
});
