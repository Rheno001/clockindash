// app/(tabs)/home.tsx
import { View, Text, StyleSheet } from 'react-native';
import React from 'react';

const LandScreen: React.FC = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to Unveiling and Rebranding Nigeria intitative</Text>
      <Text style={styles.subtitle}>Redicovering Nigeria by Nigerians</Text>
    </View>
  );
};

export default LandScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b7019ff',
    padding: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 12,
    fontFamily:'cursive',
    textAlign:'center',
    color: '#ffffffff',
  },
  subtitle: {
    fontSize: 18,
    color: '#ffffffff',
  },
});
