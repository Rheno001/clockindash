// app/(tabs)/about.tsx
import React from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  StatusBar,
  Image,
} from "react-native";
import { Feather } from "@expo/vector-icons";

const AboutScreen = () => {
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#008751" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.logoBox}>
          <Image 
            source={require("../../assets/images/URNI.png")}
            style={{ width: 200, height: 200 }}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.title}>About URNI</Text>
        <Text style={styles.subtitle}>
          Unveiling and Rebranding Nigeria Initiative
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Main Content Card */}
        <View style={styles.card}>
          {/* Vision */}
          <View style={styles.section}>
            <Feather name="globe" size={28} color="#008751" />
            <Text style={styles.sectionTitle}>Our Vision</Text>
            <Text style={styles.paragraph}>
              To foster a nation where Nigerians, both at home and abroad, 
              celebrate their heritage and actively contribute to the country's development.
            </Text>
          </View>

          {/* Mission */}
          <View style={styles.section}>
            <Feather name="cpu" size={28} color="#008751" />
            <Text style={styles.sectionTitle}>Our Mission</Text>
            <Text style={styles.paragraph}>
              To project the positive image of Nigeria; using technology and 
              community engagement to inspire patriotism in Nigerians.
            </Text>
          </View>

          {/* Who We Are */}
          <View style={styles.section}>
            <Feather name="users" size={28} color="#008751" />
            <Text style={styles.sectionTitle}>Who we are</Text>
            <Text style={styles.paragraph}>
              Unveiling and Rebranding Nigeria Initiative is a non-governmental 
              organization (NGO) dedicated to showcasing Nigeria's true potential, 
              her people, and heritage to the world. 
              The Initiative aims to leverage information technology and community 
              engagement to unveil Nigeria as a dynamic, rich and multifaceted country 
              with vast potential for achieving greatness.
            </Text>
          </View>

          {/* Patron */}
          <View style={styles.section}>
            <Feather name="flag" size={28} color="#008751" />
            <Text style={styles.sectionTitle}>Our Patron</Text>

            <Text style={styles.paragraph}>
              <Text style={{ fontWeight: "bold" }}>
                Amb. Hassan Ardo Tukur, MFR, OFR
              </Text>{"\n"}
              Patron, Unveiling and Rebranding Nigeria Initiative.{"\n\n"}

              Ambassador Hassan Ardo Tukur is a visionary Nigerian diplomat whose 
              career is marked by a profound dedication to peace, development, 
              and global cooperation.
            </Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            A Non-Profit Initiative • Federal Republic of Nigeria
          </Text>
          <Text style={styles.copyright}>
            © 2025 URNI • All Rights Reserved
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default AboutScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
  },

  header: {
    backgroundColor: "#ffffffff",
    paddingTop: 50,
    paddingBottom: 40,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },

  logoBox: {
   
   
   
    justifyContent: "center",
    alignItems: "center",

  //  backgroundColor:"white",
    width: 350,
    height: 150,
    overflow: "hidden",
  },

  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#000000ff",
    marginTop: 8,
  },

  subtitle: {
    fontSize: 16,
    color: "#858585ff",
    marginTop: 6,
    fontWeight: "600",
  },

  scrollContent: {
    paddingBottom: 40,
  },

  card: {
    marginTop: 10,
    marginHorizontal: 20,
    // backgroundColor: "#fff",
    borderRadius: 24,
    padding: 28,
    elevation: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },

  section: {
    marginBottom: 28,
  },

  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#008751",
    marginTop: 12,
    marginBottom: 10,
  },

  paragraph: {
    fontSize: 16.5,
    lineHeight: 26,
    color: "#858585ff",
    textAlign: "justify",
  },

  footer: {
    marginTop: 30,
    paddingVertical: 20,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#eee",
  },

  footerText: {
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },

  copyright: {
    fontSize: 12,
    color: "#999",
    marginTop: 8,
  },
});
