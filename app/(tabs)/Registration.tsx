// app/(tabs)/Registration.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  SafeAreaView,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { register, getBranches, getDepartments } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { useRouter } from "expo-router";

// Role options
const ROLES = ['GENERAL_STAFF', 'DEPARTMENT_HEAD', 'ADMIN', 'ME_QC', 'CEO'];

const RegistrationScreen = () => {
  const { isAuthenticated, userRole, isLoading } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  // State variables
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [selectedDepartment, setSelectedDepartment] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [showBranchPicker, setShowBranchPicker] = useState(false);
  const [showDepartmentPicker, setShowDepartmentPicker] = useState(false);
  const [showRolePicker, setShowRolePicker] = useState(false);

  // Date of Birth picker states
  const [dobDay, setDobDay] = useState("");
  const [dobMonth, setDobMonth] = useState("");
  const [dobYear, setDobYear] = useState("");
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);

  // Generate arrays for date pickers
  const days = Array.from({ length: 31 }, (_, i) => (i + 1).toString().padStart(2, '0'));
  const months = [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 100 }, (_, i) => (currentYear - 18 - i).toString());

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
      try {
        const { data } = await getBranches() as any;
        const branchList = Array.isArray(data) ? data : (data.data || []);
        if (branchList.length > 0) {
          setBranches(branchList);
          return;
        }
      } catch (e) {
        // Fallback
      }

      // Fallback request
      const { api } = await import('@/services/api');
      const res = await api.get('/api/branches');
      const data = res.data;
      const branchList = Array.isArray(data) ? data : (data.data || []);
      setBranches(branchList);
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
      setDepartments(deptList);
    } catch (error: any) {
      console.error("Failed to fetch departments:", error);
    } finally {
      setLoadingDepartments(false);
    }
  };

  const validateDate = (dateString: string): boolean => {
    const regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!regex.test(dateString)) return false;
    const date = new Date(dateString);
    return date instanceof Date && !isNaN(date.getTime());
  };

  const handleRegister = async () => {
    if (!name || !email || !role || !phone || !dobDay || !dobMonth || !dobYear || !password || !selectedBranch) {
      Alert.alert("Error", "Please fill in all required fields.");
      return;
    }

    // Format date as YYYY-MM-DD
    const formattedDob = `${dobYear}-${dobMonth}-${dobDay}`;

    // Prepare payload
    let deptId = selectedDepartment?.id;
    let deptName = selectedDepartment?.name || department;

    // If no ID but name matches an existing department, use that ID
    if (!deptId && deptName) {
      const match = departments.find(d => d.name.toLowerCase() === deptName.toLowerCase());
      if (match) deptId = match.id;
    }

    try {
      const payload: any = {
        name,
        email,
        role,
        phone,
        dob: formattedDob,
        password,
        branch_id: selectedBranch.id
      };

      if (deptId) payload.department_id = deptId;
      if (deptName) payload.department = deptName;

      console.log("Registering with payload:", JSON.stringify(payload));

      const { data } = (await register(payload)) as any;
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

      Alert.alert("Success", message);

      // Reset all fields
      setName("");
      setEmail("");
      setRole("");
      setPhone("");
      setDobDay("");
      setDobMonth("");
      setDobYear("");
      setDepartment("");
      setPassword("");
      setSelectedBranch(null);
      setSelectedDepartment(null);
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err.message || "Registration failed";
      Alert.alert("Error", errMsg);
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
            onPress={() => router.push(isAuthenticated ? "/(tabs)/Dashboard" : "/(tabs)/Login")}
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
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar barStyle="light-content" backgroundColor="#008751" />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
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
              <View style={styles.datePickerRow}>
                <View style={styles.datePickerColumn}>
                  <TouchableOpacity
                    style={[styles.datePickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setShowDayPicker(!showDayPicker)}
                  >
                    <Text style={[styles.datePickerButtonText, !dobDay && { color: colors.textSecondary }, dobDay && { color: colors.text }]}>
                      {dobDay || "Day"}
                    </Text>
                    <Ionicons name={showDayPicker ? "chevron-up" : "chevron-down"} size={16} color={colors.icon} />
                  </TouchableOpacity>
                  {showDayPicker && (
                    <ScrollView style={styles.dateDropdownList} nestedScrollEnabled={true}>
                      {days.map((day) => (
                        <TouchableOpacity
                          key={day}
                          style={styles.dateDropdownItem}
                          onPress={() => {
                            setDobDay(day);
                            setShowDayPicker(false);
                          }}
                        >
                          <Text style={styles.dateDropdownItemText}>{day}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </View>

                {/* Month Picker */}
                <View style={styles.datePickerColumn}>
                  <TouchableOpacity
                    style={[styles.datePickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setShowMonthPicker(!showMonthPicker)}
                  >
                    <Text style={[styles.datePickerButtonText, !dobMonth && { color: colors.textSecondary }, dobMonth && { color: colors.text }]}>
                      {months.find(m => m.value === dobMonth)?.label || "Month"}
                    </Text>
                    <Ionicons name={showMonthPicker ? "chevron-up" : "chevron-down"} size={16} color={colors.icon} />
                  </TouchableOpacity>
                  {showMonthPicker && (
                    <ScrollView style={styles.dateDropdownList} nestedScrollEnabled={true}>
                      {months.map((month) => (
                        <TouchableOpacity
                          key={month.value}
                          style={styles.dateDropdownItem}
                          onPress={() => {
                            setDobMonth(month.value);
                            setShowMonthPicker(false);
                          }}
                        >
                          <Text style={styles.dateDropdownItemText}>{month.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </View>

                {/* Year Picker */}
                <View style={styles.datePickerColumn}>
                  <TouchableOpacity
                    style={[styles.datePickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setShowYearPicker(!showYearPicker)}
                  >
                    <Text style={[styles.datePickerButtonText, !dobYear && { color: colors.textSecondary }, dobYear && { color: colors.text }]}>
                      {dobYear || "Year"}
                    </Text>
                    <Ionicons name={showYearPicker ? "chevron-up" : "chevron-down"} size={16} color={colors.icon} />
                  </TouchableOpacity>
                  {showYearPicker && (
                    <ScrollView style={styles.dateDropdownList} nestedScrollEnabled={true}>
                      {years.map((year) => (
                        <TouchableOpacity
                          key={year}
                          style={styles.dateDropdownItem}
                          onPress={() => {
                            setDobYear(year);
                            setShowYearPicker(false);
                          }}
                        >
                          <Text style={styles.dateDropdownItemText}>{year}</Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </View>
              </View>
            </View>

            {/* Organization Info Section */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Organization Details</Text>

            {/* Branch Picker */}
            <View style={styles.pickerContainer}>
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Branch *</Text>
              <TouchableOpacity
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setShowBranchPicker(!showBranchPicker)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="business-outline" size={20} color="#008751" style={{ marginRight: 10 }} />
                  <Text style={[styles.pickerButtonText, !selectedBranch && { color: colors.textSecondary }, selectedBranch && { color: colors.text }]}>
                    {selectedBranch ? selectedBranch.name : "Select Branch"}
                  </Text>
                </View>
                <Ionicons name={showBranchPicker ? "chevron-up" : "chevron-down"} size={20} color={colors.icon} />
              </TouchableOpacity>

              {showBranchPicker && (
                <View style={styles.dropdownList}>
                  {loadingBranches ? (
                    <Text style={styles.dropdownItemText}>Loading...</Text>
                  ) : branches.length > 0 ? (
                    branches.map((branch) => (
                      <TouchableOpacity
                        key={branch.id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setSelectedBranch(branch);
                          setShowBranchPicker(false);
                        }}
                      >
                        <Text style={styles.dropdownItemText}>{branch.name}</Text>
                        <Text style={styles.dropdownItemSub}>{branch.location_city}</Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <Text style={styles.dropdownItemText}>No branches found</Text>
                  )}
                </View>
              )}
            </View>

            {/* Department Picker */}
            <View style={styles.pickerContainer}>
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Department</Text>
              <TouchableOpacity
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setShowDepartmentPicker(!showDepartmentPicker)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="people-outline" size={20} color="#008751" style={{ marginRight: 10 }} />
                  <Text style={[styles.pickerButtonText, !selectedDepartment && { color: colors.textSecondary }, selectedDepartment && { color: colors.text }]}>
                    {selectedDepartment ? selectedDepartment.name : "Select Department"}
                  </Text>
                </View>
                <Ionicons name={showDepartmentPicker ? "chevron-up" : "chevron-down"} size={20} color={colors.icon} />
              </TouchableOpacity>

              {showDepartmentPicker && (
                <View style={styles.dropdownList}>
                  {loadingDepartments ? (
                    <Text style={styles.dropdownItemText}>Loading...</Text>
                  ) : departments.length > 0 ? (
                    departments.map((dept) => (
                      <TouchableOpacity
                        key={dept.id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setSelectedDepartment(dept);
                          setDepartment(dept.name);
                          setShowDepartmentPicker(false);
                        }}
                      >
                        <Text style={styles.dropdownItemText}>{dept.name}</Text>
                      </TouchableOpacity>
                    ))
                  ) : (
                    <View style={styles.dropdownItem}>
                      <Text style={styles.dropdownItemText}>No departments available</Text>
                    </View>
                  )}
                </View>
              )}

              {!selectedDepartment && (
                <TextInput
                  style={[styles.input, { marginTop: 10, paddingLeft: 15, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, color: colors.text, borderRadius: 12 }]}
                  placeholder="Or type department manually"
                  placeholderTextColor={colors.textSecondary}
                  value={department}
                  onChangeText={setDepartment}
                />
              )}
            </View>

            {/* Role Picker */}
            <View style={styles.pickerContainer}>
              <Text style={[styles.pickerLabel, { color: colors.text }]}>Role / Position</Text>
              <TouchableOpacity
                style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                onPress={() => setShowRolePicker(!showRolePicker)}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="id-card-outline" size={20} color="#008751" style={{ marginRight: 10 }} />
                  <Text style={[styles.pickerButtonText, !role && { color: colors.textSecondary }, role && { color: colors.text }]}>
                    {role || "Select Role"}
                  </Text>
                </View>
                <Ionicons name={showRolePicker ? "chevron-up" : "chevron-down"} size={20} color={colors.icon} />
              </TouchableOpacity>

              {showRolePicker && (
                <View style={styles.dropdownList}>
                  {ROLES.map((roleOption) => (
                    <TouchableOpacity
                      key={roleOption}
                      style={styles.dropdownItem}
                      onPress={() => {
                        setRole(roleOption);
                        setShowRolePicker(false);
                      }}
                    >
                      <Text style={styles.dropdownItemText}>{roleOption}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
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
            <TouchableOpacity style={styles.registerButton} onPress={handleRegister} activeOpacity={0.8}>
              <Text style={styles.registerButtonText}>Create Account</Text>
              <Ionicons name="arrow-forward" size={20} color="#fff" style={{ marginLeft: 8 }} />
            </TouchableOpacity>

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.textSecondary }]}>
                By registering, you agree to our Terms & Conditions
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingTop: 60,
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
  dropdownList: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 5,
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    maxHeight: 200,
  },
  dropdownItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#333',
  },
  dropdownItemSub: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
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
  datePickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  datePickerColumn: {
    flex: 1,
  },
  datePickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 56,
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  datePickerButtonText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  dateDropdownList: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 5,
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    maxHeight: 150,
  },
  dateDropdownItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  dateDropdownItemText: {
    fontSize: 14,
    color: '#333',
  },
});