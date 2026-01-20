import CustomAlert, { AlertType } from "@/components/CustomAlert";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { api, getBranches, getDepartments, register } from "@/services/api";
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";

import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";
import DropDownPicker from 'react-native-dropdown-picker';
import { SafeAreaView } from "react-native-safe-area-context";


// Role options
const ROLES = ['GENERAL_STAFF', 'CORPER', 'ADMIN', 'ME_QC', 'CEO'];

const formatRoleLabel = (role: string) => {
  switch (role) {
    case 'GENERAL_STAFF':
      return 'GENERAL STAFF';
    case 'CORPER':
      return 'CORPER';
    case 'ME_QC':
      return 'ME&QC';
    default:
      return role;
  }
};

const RegistrationScreen = () => {
  const { isAuthenticated, userRole, isLoading } = useAuth();
  const { colors, actualTheme } = useTheme();
  const router = useRouter();

  // State variables
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Date Picker State
  const [dateOfBirth, setDateOfBirth] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Profile Pic State
  const [profilePic, setProfilePic] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dropdown States
  const [role, setRole] = useState(null);
  const [roleOpen, setRoleOpen] = useState(false);
  const [roleItems, setRoleItems] = useState(ROLES.map(r => ({ label: formatRoleLabel(r), value: r })));

  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [branchOpen, setBranchOpen] = useState(false);
  const [branchItems, setBranchItems] = useState<any[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);

  // Department State
  const [selectedDepartmentId, setSelectedDepartmentId] = useState(null);
  const [deptOpen, setDeptOpen] = useState(false);
  const [deptItems, setDeptItems] = useState<any[]>([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [manualDepartment, setManualDepartment] = useState("");

  // Alert State
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertType, setAlertType] = useState<AlertType>("info");
  const [onAlertConfirm, setOnAlertConfirm] = useState<(() => void) | undefined>(undefined);
  const [alertButtons, setAlertButtons] = useState<any[] | undefined>(undefined);

  const showAlert = (title: string, message: string, type: AlertType = "info", onConfirm?: () => void, buttons?: any[]) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertType(type);
    setOnAlertConfirm(() => onConfirm);
    setAlertButtons(buttons);
    setAlertVisible(true);
  };

  // Check for access permissions
  const allowedRoles = ['CEO', 'ME_QC', 'ADMIN'];
  const hasAccess = isAuthenticated && userRole && allowedRoles.includes(userRole);

  // Fetch branches and departments on mount (only if has access)
  useEffect(() => {
    if (hasAccess) {
      fetchBranches();
      fetchDepartments();
    }
  }, [hasAccess]);

  const fetchBranches = async () => {
    try {
      setLoadingBranches(true);
      let branchList: any[] = [];

      try {
        const { data } = await getBranches() as any;
        branchList = Array.isArray(data) ? data : (data.data || []);
      } catch (e) {
        // Fallback request
        try {
          const { api } = await import('@/services/api');
          const res = await api.get('/api/branches');
          const data = res.data;
          branchList = Array.isArray(data) ? data : (data.data || []);
        } catch (err) {
          console.error("Fallback branch fetch failed:", err);
        }
      }

      const items = branchList.map((b: any) => ({
        label: `${b.name}`,
        value: b.id,
        testID: b.name
      }));
      setBranchItems(items);
    } catch (error: any) {
      console.error("Failed to fetch branches:", error);
    } finally {
      setLoadingBranches(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      setLoadingDepartments(true);
      const { data } = await getDepartments() as any;
      const deptList = Array.isArray(data) ? data : (data.data || []);

      const items = deptList.map((d: any) => ({
        label: d.name,
        value: d.id
      }));
      setDeptItems(items);
    } catch (error: any) {
      console.error("Failed to fetch departments:", error);
    } finally {
      setLoadingDepartments(false);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    const currentDate = selectedDate || dateOfBirth;
    setShowDatePicker(Platform.OS === 'ios');
    setDateOfBirth(currentDate);
  };

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert("Permission Denied", "Sorry, we need camera roll permissions to make this work!", "warning");
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      });

      if (!result.canceled) {
        setProfilePic(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Error picking image:", error);
      showAlert("Error", "Failed to pick image", "error");
    }
  };

  const handleRegister = async () => {
    if (!name || !email || !role || !phone || !password || !selectedBranchId) {
      showAlert("Error", "Please fill in all required fields.", "warning");
      return;
    }

    // Format date as YYYY-MM-DD
    const formattedDob = dateOfBirth.toISOString().split('T')[0];

    setIsSubmitting(true);
    try {
      // Create FormData to support image upload
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('email', email.trim().toLowerCase());
      formData.append('role', role);
      formData.append('phone', phone.trim());
      formData.append('dob', formattedDob);
      formData.append('password', password);

      if (selectedBranchId) {
        formData.append('branch_id', selectedBranchId);
      }

      if (selectedDepartmentId) {
        formData.append('department_id', selectedDepartmentId);
        const dept = deptItems.find(d => d.value === selectedDepartmentId);
        if (dept) formData.append('department', dept.label);
      } else if (manualDepartment) {
        formData.append('department', manualDepartment.trim());
      }

      if (profilePic) {
        const fileName = profilePic.split('/').pop() || `profile_${Date.now()}.jpg`;
        const match = /\.(\w+)$/.exec(fileName);
        const type = match ? `image/${match[1] === 'jpg' ? 'jpeg' : match[1]}` : `image/jpeg`;

        // React Native specific FormData file object
        const fileObj = {
          uri: profilePic,
          name: fileName,
          type: type,
        };

        formData.append('profile_pic', fileObj as any);
        console.log("Attached profile_pic:", fileObj.name);
      }

      console.log("Submitting registration to:", api.defaults.baseURL);

      const response = await register(formData);
      const { data } = response;
      const message = data?.message || "Registered successfully";
      const token = data?.token || data?.accessToken || data?.data?.token;

      if (token) {
        try {
          const { saveToken } = await import("@/services/auth");
          await saveToken(token);
        } catch (e) {
          console.warn("Failed to save token after registration", e);
        }
      }

      showAlert("Success", message, "success");

      // Reset all fields
      setName("");
      setEmail("");
      setRole(null);
      setPhone("");
      setDateOfBirth(new Date());
      setManualDepartment("");
      setSelectedDepartmentId(null);
      setPassword("");
      setSelectedBranchId(null);
      setProfilePic(null);
    } catch (err: any) {
      console.error("Full Registration Error:", err);
      const errMsg = err?.response?.data?.message || err.message || "Registration failed";
      showAlert("Error", errMsg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Show loading state
  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#008751" />
          <Text style={styles.loadingText}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Show access denied screen if user doesn't have permission
  if (!isAuthenticated || !hasAccess) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#fff" />
        <View style={styles.centerContent}>
          <Ionicons name="lock-closed-outline" size={80} color="#999" />
          <Text style={styles.accessDeniedTitle}>Access Restricted</Text>
          <Text style={styles.accessDeniedText}>
            {!isAuthenticated
              ? "You need to log in to access this page."
              : "Only authorized personnel (CEO, ME_QC, ADMIN) can access staff onboarding."}
          </Text>
          <Text style={styles.accessDeniedRole}>
            {userRole ? `Your current role: ${userRole}` : ""}
          </Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.push(isAuthenticated ? "/Dashboard" : "/Login")}
          >
            <Ionicons name="arrow-back" size={20} color="#fff" style={{ marginRight: 8 }} />
            <Text style={styles.backButtonText}>
              {isAuthenticated ? "Go to Dashboard" : "Go to Login"}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Show registration form if user has access
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar
        barStyle={actualTheme === 'dark' ? "light-content" : "light-content"}
        backgroundColor="transparent"
        translucent={true}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={true}
        >
          {/* Header Section */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Image
                source={require("../../assets/images/URNI.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.title}>Onboard Staff</Text>
            <Text style={styles.subtitle}>Create official staff account</Text>
          </View>

          <View style={styles.formContainer}>
            {/* Profile Pic Upload Section */}
            <View style={styles.imagePickerSection}>
              <TouchableOpacity style={styles.imagePickerContainer} onPress={pickImage}>
                {profilePic ? (
                  <Image source={{ uri: profilePic }} style={styles.previewImage} />
                ) : (
                  <View style={styles.imagePlaceholder}>
                    <Ionicons name="camera-outline" size={40} color="#008751" />
                    <Text style={styles.imagePlaceholderText}>Upload Photo</Text>
                  </View>
                )}
                <View style={styles.editBadge}>
                  <Ionicons name="pencil" size={14} color="#fff" />
                </View>
              </TouchableOpacity>
            </View>

            {/* Personal Info Section */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Personal Information</Text>

            <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.inputIconContainer, { borderRightColor: colors.border }]}>
                <Ionicons name="person-outline" size={20} color="#008751" />
              </View>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Full Name"
                placeholderTextColor={colors.textSecondary}
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.inputIconContainer, { borderRightColor: colors.border }]}>
                <Ionicons name="mail-outline" size={20} color="#008751" />
              </View>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Email Address"
                placeholderTextColor={colors.textSecondary}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.inputIconContainer, { borderRightColor: colors.border }]}>
                <Ionicons name="call-outline" size={20} color="#008751" />
              </View>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Phone Number (+234...)"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>

            {/* Date of Birth Picker */}
            <View style={styles.datePickerContainer}>
              <Text style={styles.pickerLabel}>Date of Birth *</Text>
              <TouchableOpacity
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setShowDatePicker(true)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="calendar-outline" size={20} color="#008751" style={{ marginRight: 10 }} />
                  <Text style={[styles.pickerButtonText, { color: colors.text }]}>
                    {dateOfBirth.toDateString()}
                  </Text>
                </View>
                <Ionicons name="chevron-down" size={20} color={colors.icon} />
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  testID="dateTimePicker"
                  value={dateOfBirth}
                  mode="date"
                  is24Hour={true}
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                  onChange={onDateChange}
                  maximumDate={new Date()}
                />
              )}
            </View>

            {/* Organization Info Section */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Organization Details</Text>

            {/* Branch Picker */}
            <View style={[styles.pickerContainer, { zIndex: 3000 }]}>
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Branch</Text>
              <DropDownPicker
                open={branchOpen}
                value={selectedBranchId}
                items={branchItems}
                onOpen={() => {
                  setDeptOpen(false);
                  setRoleOpen(false);
                }}
                setOpen={setBranchOpen}
                setValue={setSelectedBranchId}
                setItems={setBranchItems}
                placeholder="Select Branch"
                listMode="SCROLLVIEW"
                loading={loadingBranches}
                searchable={true}
                searchPlaceholder="Search branches..."
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                textStyle={{ color: colors.text, fontSize: 16 }}
                labelStyle={{ color: colors.text }}
                placeholderStyle={{ color: colors.textSecondary }}
                dropDownContainerStyle={{ backgroundColor: colors.card, borderColor: colors.border }}
                theme={actualTheme === 'dark' ? "DARK" : "LIGHT"}
              />
            </View>

            {/* Department Picker */}
            <View style={[styles.pickerContainer, { zIndex: 2000 }]}>
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Department</Text>
              <DropDownPicker
                open={deptOpen}
                value={selectedDepartmentId}
                items={deptItems}
                onOpen={() => {
                  setBranchOpen(false);
                  setRoleOpen(false);
                }}
                setOpen={setDeptOpen}
                setValue={setSelectedDepartmentId}
                setItems={setDeptItems}
                placeholder="Select Department"
                listMode="SCROLLVIEW"
                loading={loadingDepartments}
                searchable={true}
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                textStyle={{ color: colors.text, fontSize: 16 }}
                labelStyle={{ color: colors.text }}
                placeholderStyle={{ color: colors.textSecondary }}
                dropDownContainerStyle={{ backgroundColor: colors.card, borderColor: colors.border }}
                theme={actualTheme === 'dark' ? "DARK" : "LIGHT"}
              />

              {!selectedDepartmentId && (
                <TextInput
                  style={[styles.input, { marginTop: 10, paddingLeft: 15, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, color: colors.text, borderRadius: 12, height: 50 }]}
                  placeholder="Or type department manually"
                  placeholderTextColor={colors.textSecondary}
                  value={manualDepartment}
                  onChangeText={setManualDepartment}
                />
              )}
            </View>

            {/* Role Picker */}
            <View style={[styles.pickerContainer, { zIndex: 1000 }]}>
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Role / Position</Text>
              <DropDownPicker
                open={roleOpen}
                value={role}
                items={roleItems}
                onOpen={() => {
                  setBranchOpen(false);
                  setDeptOpen(false);
                }}
                setOpen={setRoleOpen}
                setValue={setRole}
                setItems={setRoleItems}
                placeholder="Select Role"
                listMode="SCROLLVIEW"
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                textStyle={{ color: colors.text, fontSize: 16 }}
                labelStyle={{ color: colors.text }}
                placeholderStyle={{ color: colors.textSecondary }}
                dropDownContainerStyle={{ backgroundColor: colors.card, borderColor: colors.border }}
                theme={actualTheme === 'dark' ? "DARK" : "LIGHT"}
              />
            </View>

            {/* Password Section */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Security</Text>
            <View style={[styles.inputGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.inputIconContainer, { borderRightColor: colors.border }]}>
                <Ionicons name="lock-closed-outline" size={20} color="#008751" />
              </View>
              <TextInput
                style={[styles.input, { color: colors.text }]}
                placeholder="Create Password"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>

            {/* Register Button */}
            <TouchableOpacity
              style={[styles.registerButton, isSubmitting && { opacity: 0.7 }]}
              onPress={handleRegister}
              activeOpacity={0.8}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Text style={styles.registerButtonText}>Create Account</Text>
                  <Ionicons name="arrow-forward" size={20} color="#fff" style={{ marginLeft: 8 }} />
                </>
              )}
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                By registering, you agree to our Terms & Conditions
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <CustomAlert
        visible={alertVisible}
        title={alertTitle}
        message={alertMessage}
        type={alertType}
        onClose={() => setAlertVisible(false)}
        onConfirm={onAlertConfirm}
        buttons={alertButtons}
      />
    </SafeAreaView>
  );
};

export default RegistrationScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: '#666',
  },
  accessDeniedTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 20,
    marginBottom: 10,
  },
  accessDeniedText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 10,
  },
  accessDeniedRole: {
    fontSize: 14,
    color: '#999',
    fontStyle: 'italic',
    marginBottom: 30,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#008751',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 25,
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    backgroundColor: "#008751",
    paddingTop: Platform.OS === 'ios' ? 20 : 10,
    paddingBottom: 50,
    alignItems: "center",
    borderBottomLeftRadius: 40,
    borderBottomRightRadius: 40,
    marginBottom: 20,
  },
  logoContainer: {
    width: 100,
    height: 100,
    backgroundColor: '#fff',
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  logo: {
    width: 80,
    height: 80,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#fff",
  },
  subtitle: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.9)",
    marginTop: 5,
  },
  formContainer: {
    paddingHorizontal: 24,
    marginTop: -30,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#666",
    marginTop: 20,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  imagePickerSection: {
    alignItems: 'center',
    marginVertical: 15,
  },
  imagePickerContainer: {
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#008751',
    borderStyle: 'dashed',
    overflow: 'visible',
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  previewImage: {
    width: 106,
    height: 106,
    borderRadius: 53,
  },
  imagePlaceholder: {
    alignItems: 'center',
  },
  imagePlaceholderText: {
    fontSize: 12,
    color: '#008751',
    fontWeight: '600',
    marginTop: 4,
  },
  editBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    backgroundColor: '#008751',
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#eee',
    height: 56,
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  inputIconContainer: {
    width: 50,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: '#f0f0f0',
  },
  input: {
    flex: 1,
    paddingHorizontal: 15,
    fontSize: 16,
    color: '#333',
    height: '100%',
  },
  pickerContainer: {
    marginBottom: 15,
  },
  pickerLabel: {
    fontSize: 14,
    color: '#333',
    marginBottom: 6,
    fontWeight: '500',
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 15,
    height: 56,
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  pickerButtonText: {
    fontSize: 16,
    color: '#333',
  },

  registerButton: {
    backgroundColor: "#008751",
    height: 56,
    borderRadius: 28,
    flexDirection: 'row',
    justifyContent: "center",
    alignItems: "center",
    marginTop: 30,
    elevation: 4,
    shadowColor: "#008751",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  registerButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
  footer: {
    marginTop: 20,
    alignItems: "center",
    marginBottom: 20,
  },
  footerText: {
    fontSize: 12,
    color: "#999",
    textAlign: 'center',
  },
  datePickerContainer: {
    marginBottom: 15,
  },

});