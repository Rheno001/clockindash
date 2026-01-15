import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/AuthContext';


export default function TabLayout() {
  const { userRole } = useAuth();

  // Check if user has admin privileges for actions
  const canPerformActions = userRole && ['ME_QC', 'ADMIN'].includes(userRole);
  const canViewStaff = userRole && ['CEO', 'ME_QC', 'ADMIN'].includes(userRole);
  const isCeo = userRole === 'CEO';

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#808080', // Grey when selected
        tabBarInactiveTintColor: '#000000', // Black when inactive
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: '#ffffff', // Ensure background is white so black icons show
        }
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
      {/* Staff tab - Visible to CEO and admins */}
      <Tabs.Screen
        name="Staff"
        options={{
          title: 'Staff',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="person.3.fill" color={color} />,
          // Hide this tab for GENERAL_STAFF and other non-viewers
          href: canViewStaff ? undefined : null,
        }}
      />
      {/* Attendance tab - Hidden for CEO */}
      <Tabs.Screen
        name="Attendance"
        options={{
          title: 'Attendance',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="clock.fill" color={color} />,
          href: isCeo ? null : undefined, // CEO can't have attendance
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
          // Hide this tab for CEO and GENERAL_STAFF users as they shouldn't onboarding
          href: canPerformActions ? undefined : null,
        }}
      />
      <Tabs.Screen
        name="Ticket"
        options={{
          title: 'Tickets',
          tabBarIcon: ({ color }) => <IconSymbol size={28} name="clipboard.fill" color={color} />,
          href: userRole && ['GENERAL_STAFF', 'DEPARTMENT_HEAD'].includes(userRole) ? undefined : null,
        }}
      />
    </Tabs>
  );
}
