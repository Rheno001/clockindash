import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, ScrollView, RefreshControl } from 'react-native';
import { createBranch, getBranches, setAuthToken } from '@/services/api';
import { getToken } from '@/services/auth';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';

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

    useEffect(() => {
        const init = async () => {
            // Ensure auth token is set
            const token = await getToken();
            if (token) {
                setAuthToken(token);
                getCurrentLocation();
                fetchBranches();
            } else {
                Alert.alert("Authentication Required", "Please login to continue.", [
                    { text: "OK", onPress: () => router.push("/(tabs)/Login") }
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
                Alert.alert("Session Expired", "Please login again.", [
                    { text: "OK", onPress: () => router.push("/(tabs)/Login") }
                ]);
            } else if (error?.response?.status === 403) {
                Alert.alert("Permission Denied", "You do not have permission to view branches.");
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
                Alert.alert("Permission Error", "Location permission is required to create a branch at your current location.");
                return;
            }

            const loc = await Location.getCurrentPositionAsync({});
            setLocation({
                lat: loc.coords.latitude,
                long: loc.coords.longitude
            });
            setLocationError(null);

            // Reverse Geocode
            try {
                const reverseGeocoded = await Location.reverseGeocodeAsync({
                    latitude: loc.coords.latitude,
                    longitude: loc.coords.longitude
                });

                if (reverseGeocoded.length > 0) {
                    const details = reverseGeocoded[0];
                    console.log("Reverse Geocoded:", details);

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
                // Fallback or keep null
            }

        } catch (error) {
            console.error("Error getting location:", error);
            setLocationError('Failed to get current location');
            Alert.alert("Location Error", "Could not fetch your GPS coordinates. Please ensure GPS is enabled.");
        }
    };

    const handleCreateBranch = async () => {
        if (!location) {
            Alert.alert("Location Missing", "Please wait for GPS location to be detected.");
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

            console.log("Creating branch with payload:", payload);
            const { data } = await createBranch(payload);
            console.log("Branch created:", data);

            Alert.alert(
                "🎉 Success!",
                `Branch "${payload.name}" created successfully!`,
                [{ text: "OK" }]
            );

            // Refresh list
            fetchBranches();

        } catch (error: any) {
            console.error("Failed to create branch:", error?.response?.data || error);
            const errorMessage = error?.response?.data?.message || "";

            if (error?.response?.status === 401) {
                Alert.alert("Session Expired", "Please login again.", [
                    { text: "OK", onPress: () => router.push("/(tabs)/Login") }
                ]);
                return;
            }

            if (error?.response?.status === 403) {
                Alert.alert("Permission Denied", "You do not have permission to create a branch. Only admins can perform this action.", [
                    { text: "OK" }
                ]);
                return;
            }

            // Check if error indicates branch already exists
            if (errorMessage.toLowerCase().includes("exist") || errorMessage.toLowerCase().includes("already")) {
                Alert.alert(
                    "⚠️ Branch Exists",
                    "Branch is already created",
                    [{ text: "OK" }]
                );
            } else {
                Alert.alert(
                    "❌ Creation Failed",
                    errorMessage || "Failed to create branch. Please try again.",
                    [{ text: "OK" }]
                );
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <ScrollView
            contentContainerStyle={styles.container}
            refreshControl={
                <RefreshControl refreshing={fetchingBranches} onRefresh={fetchBranches} />
            }
        >
            <Text style={styles.title}>Create Branch</Text>
            <Text style={styles.subtitle}>Using Device Location</Text>

            <View style={styles.card}>
                {addressDetails ? (
                    <>
                        <Text style={styles.label}><Text style={styles.bold}>Name:</Text> {addressDetails.name}</Text>
                        <Text style={styles.label}><Text style={styles.bold}>City:</Text> {addressDetails.city}</Text>
                        <Text style={styles.label}><Text style={styles.bold}>Address:</Text> {addressDetails.address}</Text>
                    </>
                ) : (
                    <View style={styles.loadingLocation}>
                        <Text style={styles.loadingText}>Fetching address details...</Text>
                    </View>
                )}

                <View style={styles.divider} />

                <Text style={styles.sectionHeader}>GPS Coordinates</Text>
                {location ? (
                    <>
                        <Text style={styles.gpsText}>Latitude: {location.lat}</Text>
                        <Text style={styles.gpsText}>Longitude: {location.long}</Text>
                        <View style={styles.badge}>
                            <Ionicons name="checkmark-circle" size={16} color="#fff" />
                            <Text style={styles.badgeText}>Live Location Detected</Text>
                        </View>
                    </>
                ) : (
                    <View style={styles.loadingLocation}>
                        <ActivityIndicator size="small" color="#008751" />
                        <Text style={styles.loadingText}>Detecting location...</Text>
                        {locationError && <Text style={styles.errorText}>{locationError}</Text>}
                        <TouchableOpacity onPress={getCurrentLocation} style={styles.retryBtn}>
                            <Text style={styles.retryText}>Retry</Text>
                        </TouchableOpacity>
                    </View>
                )}

                <View style={styles.divider} />
                <Text style={styles.label}><Text style={styles.bold}>Radius:</Text> 50m</Text>
            </View>

            <TouchableOpacity
                style={[styles.button, (!location || loading) && styles.buttonDisabled]}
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
                <Text style={styles.listTitle}>Existing Branches ({branches.length})</Text>
                {fetchingBranches && branches.length === 0 ? (
                    <ActivityIndicator color="#008751" style={{ marginTop: 20 }} />
                ) : (
                    branches.map((branch, index) => (
                        <TouchableOpacity
                            key={branch.id || index}
                            style={styles.branchItem}
                            onPress={() => router.push(`/branch/${branch.id}`)}
                        >
                            <View style={styles.branchIcon}>
                                <Ionicons name="business" size={24} color="#008751" />
                            </View>
                            <View style={styles.branchInfo}>
                                <Text style={styles.branchName}>{branch.name}</Text>
                                <Text style={styles.branchAddress}>{branch.address}, {branch.location_city}</Text>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color="#ccc" />
                        </TouchableOpacity>
                    ))
                )}
                {!fetchingBranches && branches.length === 0 && (
                    <Text style={styles.emptyText}>No branches found.</Text>
                )}
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        padding: 20,
        backgroundColor: '#f5f5f5',


    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        marginTop: 25,
        textAlign: 'center',
        color: '#008751',
    },
    subtitle: {
        fontSize: 16,
        color: '#666',
        textAlign: 'center',
        marginBottom: 30,
    },
    card: {
        backgroundColor: '#fff',
        padding: 25,
        borderRadius: 16,
        marginBottom: 25,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
    },
    label: {
        fontSize: 16,
        marginBottom: 12,
        color: '#333',
    },
    bold: {
        fontWeight: '700',
        color: '#111',
    },
    divider: {
        height: 1,
        backgroundColor: '#eee',
        marginVertical: 15,
    },
    sectionHeader: {
        fontSize: 14,
        fontWeight: '600',
        color: '#999',
        marginBottom: 10,
        textTransform: 'uppercase',
    },
    gpsText: {
        fontSize: 18,
        fontFamily: 'monospace',
        color: '#008751',
        marginBottom: 5,
    },
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#10b981',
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
        color: '#666',
    },
    errorText: {
        color: '#ef4444',
        marginTop: 5,
        fontSize: 12,
    },
    retryBtn: {
        marginTop: 10,
        padding: 8,
    },
    retryText: {
        color: '#008751',
        fontWeight: '600',
    },
    button: {
        backgroundColor: '#008751',
        padding: 18,
        borderRadius: 14,
        alignItems: 'center',
        shadowColor: '#008751',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    buttonDisabled: {
        backgroundColor: '#a5d6a7',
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
        color: '#333',
        marginBottom: 15,
    },
    branchItem: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        padding: 15,
        borderRadius: 12,
        marginBottom: 10,
        alignItems: 'center',
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
    },
    branchIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#e6f4ea',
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
        color: '#333',
    },
    branchAddress: {
        fontSize: 14,
        color: '#666',
        marginTop: 2,
    },
    emptyText: {
        textAlign: 'center',
        color: '#999',
        marginTop: 20,
        fontStyle: 'italic',
    },
});
