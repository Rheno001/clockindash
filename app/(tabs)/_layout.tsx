import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { userRole } = useAuth();

  // Check if user has admin privileges
  const isAdmin = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);
  const isGeneralStaff = userRole === 'GENERAL_STAFF';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        headerShown: false,
        tabBarButton: HapticTab,
      }}>
      <Tabs.Screen
        name="index"
        options={{
          href: null,
        }}
      />
      <Tabs.Screen
        name="Dashboard"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="house.fill" color={color} />,
        }}
      />
      {/* Staff tab - Only visible to admins */}
      <Tabs.Screen
        name="Staff"
        options={{
          title: 'Staff',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.3.fill" color={color} />,
          // Hide this tab for GENERAL_STAFF users
          href: isAdmin ? undefined : null,
        }}
      />
      {/* Attendance tab - Visible to all users */}
      <Tabs.Screen
        name="Attendance"
        options={{
          title: 'Attendance',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="clock.fill" color={color} />,
        }}
      />
      {/* Account tab - Hidden, accessible from drawer */}
      <Tabs.Screen
        name="Account"
        options={{
          href: null, // Hide from tab bar
        }}
      />
      <Tabs.Screen
        name="Registration"
        options={{
          title: 'Onboard staff',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.badge.plus.fill" color={color} />,
          // Hide this tab for GENERAL_STAFF users
          href: isAdmin ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="Ticket"
        options={{
          title: 'Tickets',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="clipboard.fill" color={color} />,
        }}
      />
    </Tabs>
  );
}
