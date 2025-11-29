// app/(tabs)/registration.tsx
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Image,
  SafeAreaView,
  StatusBar,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { register, getBranches, getDepartments } from "../services/api";
import { Ionicons } from "@expo/vector-icons";

const RegistrationScreen: React.FC = () => {
  const { email: preEmail } = useLocalSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [department, setDepartment] = useState("");
  const [password, setPassword] = useState("");

  // Branch selection state
  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<any>(null);
  const [showBranchPicker, setShowBranchPicker] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);

  // Department selection state
  const [departments, setDepartments] = useState<any[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState<any>(null);
  const [showDepartmentPicker, setShowDepartmentPicker] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(false);

  useEffect(() => {
    fetchBranches();
    fetchDepartments();
  }, []);

  const fetchBranches = async () => {
    try {
      setLoadingBranches(true);
      const { data } = await getBranches() as any;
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
    if (!name || !email || !role || !phone || !dob || !password || !selectedBranch) {
      Alert.alert("Error", "Please fill in all required fields.");
      return;
    }

    if (!validateDate(dob)) {
      Alert.alert("Invalid Date", "Please enter date of birth in YYYY-MM-DD format (e.g., 1990-01-15)");
      return;
    }

    try {
      const payload = {
        name,
        email,
        role,
        phone,
        dob,
        department: selectedDepartment ? selectedDepartment.name : department,
        password,
        branch_id: selectedBranch.id
      };

      const { data } = (await register(payload)) as any;
      const message = data?.message || "Registered successfully";
      const token = data?.token || data?.accessToken || data?.data?.token;
      if (token) {
        try {
          const { saveToken } = await import("../services/auth");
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
      setDob("");
      setDepartment("");
      setPassword("");
      setSelectedBranch(null);
      setSelectedDepartment(null);
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || err.message || "Registration failed";
      Alert.alert("Error", errMsg);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#008751" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image
              source={require("../../assets/images/URNI.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.title}>Create Your Account</Text>
          <Text style={styles.subtitle}>Unveiling and Rebranding Nigeria Initiative</Text>
        </View>

        <View style={styles.formCard}>
          {/* Full Name */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Full Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter your full name"
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* Email */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {/* Branch Selection */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Select Branch *</Text>
            <TouchableOpacity
              style={styles.selectButton}
              onPress={() => setShowBranchPicker(!showBranchPicker)}
            >
              <Text style={[styles.selectButtonText, !selectedBranch && { color: '#999' }]}>
                {selectedBranch ? selectedBranch.name : "Tap to select a branch"}
              </Text>
              <Ionicons name={showBranchPicker ? "chevron-up" : "chevron-down"} size={20} color="#666" />
            </TouchableOpacity>

            {showBranchPicker && (
              <View style={styles.dropdownContainer}>
                {loadingBranches ? (
                  <Text style={styles.dropdownItem}>Loading branches...</Text>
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
                  <View style={styles.dropdownItem}>
                    <Text style={styles.dropdownItemText}>No branches available</Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Department Selection */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Department (Optional)</Text>
            <TouchableOpacity
              style={styles.selectButton}
              onPress={() => setShowDepartmentPicker(!showDepartmentPicker)}
            >
              <Text style={[styles.selectButtonText, !selectedDepartment && { color: '#999' }]}>
                {selectedDepartment ? selectedDepartment.name : "Tap to select a department"}
              </Text>
              <Ionicons name={showDepartmentPicker ? "chevron-up" : "chevron-down"} size={20} color="#666" />
            </TouchableOpacity>

            {showDepartmentPicker && (
              <View style={styles.dropdownContainer}>
                {loadingDepartments ? (
                  <Text style={styles.dropdownItem}>Loading departments...</Text>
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
                    <Text style={styles.dropdownItemSub}>You can type manually below</Text>
                  </View>
                )}
              </View>
            )}

            {/* Manual department input */}
            <TextInput
              style={[styles.input, { marginTop: 10 }]}
              placeholder="Or type department manually"
              value={department}
              onChangeText={setDepartment}
            />
          </View>

          {/* Role */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Role / Position</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. HOD, Student, Staff"
              value={role}
              onChangeText={setRole}
            />
          </View>

          {/* Phone */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="+234 800 000 0000"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
          </View>

          {/* Date of Birth */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Date of Birth</Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD (e.g., 1990-01-15)"
              value={dob}
              onChangeText={setDob}
              maxLength={10}
            />
            <Text style={styles.helperText}>Format: YYYY-MM-DD</Text>
          </View>

          {/* Password */}
          <View style={styles.inputWrapper}>
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter secure password"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {/* Register Button */}
          <TouchableOpacity style={styles.registerButton} onPress={handleRegister}>
            <Text style={styles.registerButtonText}>Register Now</Text>
          </TouchableOpacity>

        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            © 2025 URNI • Federal Republic of Nigeria
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default RegistrationScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    backgroundColor: "#008751",
    paddingTop: 50,
    paddingBottom: 40,
    alignItems: "center",
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  logoContainer: {
    width: 200,
    height: 200,
    borderRadius: 65,
    padding: 12,
    marginBottom: 20,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 6,
    borderColor: "green",
    elevation: 12,
  },
  logo: {
    width: 180,
    height: 180,
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#fff",
    marginTop: 8,
  },
  subtitle: {
    fontSize: 16,
    color: "#ccffcc",
    marginTop: 6,
    fontWeight: "600",
  },
  formCard: {
    marginTop: -40,
    marginHorizontal: 24,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 32,
    elevation: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.18,
    shadowRadius: 25,
  },
  inputWrapper: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    color: "#222",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 14,
    padding: 16,
    fontSize: 16,
    backgroundColor: "#fafafa",
  },
  helperText: {
    fontSize: 12,
    color: "#666",
    marginTop: 4,
    fontStyle: "italic",
  },
  selectButton: {
    borderWidth: 1.5,
    borderColor: "#ddd",
    borderRadius: 14,
    padding: 16,
    backgroundColor: "#fafafa",
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectButtonText: {
    fontSize: 16,
    color: '#222',
  },
  dropdownContainer: {
    marginTop: 10,
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#eee',
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    maxHeight: 200,
  },
  dropdownItem: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  dropdownItemSub: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  registerButton: {
    backgroundColor: "#008751",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    marginTop: 16,
    elevation: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
  },
  registerButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  footer: {
    marginTop: 50,
    alignItems: "center",
  },
  footerText: {
    fontSize: 13,
    color: "#777",
    fontWeight: "500",
  },
});