import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeContext';
import { useNeuColors } from '../theme/neuTheme';
import { ResponsiveTabBar, WEB_CONTENT_OFFSET } from '../components/nav/WebSidebar';
import { useIsWebWide } from '../hooks/useIsWebWide';
import { desktopScreenLayout } from '../components/layout/DesktopContent';
import { Home, Users, BarChart3, User } from 'lucide-react-native';
import { AdminDashboard } from '../screens/admin/AdminDashboard';
import { AdminManageTeachersScreen } from '../screens/admin/AdminManageTeachersScreen';
import { ApprovalRequestsScreen } from '../screens/admin/ApprovalRequestsScreen';
import { AdminManageStudentsScreen } from '../screens/admin/AdminManageStudentsScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { AdminSubjectAssignmentScreen } from '../screens/admin/AdminSubjectAssignmentScreen';
import { AdminActivityLogsScreen } from '../screens/admin/AdminActivityLogsScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';
import { SettingsScreen } from '../screens/common/SettingsScreen';
import { EditorSettingsScreen } from '../screens/common/EditorSettingsScreen';
import { InviteTeacherScreen } from '../screens/admin/InviteTeacherScreen';
import { ClassViewScreen } from '../screens/class/ClassViewScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { useAuthStore } from '../stores/authStore';
import { HOME_ROUTE, showApprovalPopup } from './pendingApproval';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const AdminTabBar = () => {
  const isPending = useAuthStore((s) => s.user?.status === 'pending');
  const isWebWide = useIsWebWide();

  // A waiting HOD keeps the tab bar, but every tab except Home re-pops the
  // approval message instead of navigating. The global guard in AppNavigator is
  // the backstop for everything that does not go through a tab press.
  const blockUnlessHome = (routeName: string) => (e: any) => {
    if (isPending && routeName !== HOME_ROUTE) {
      e.preventDefault();
      showApprovalPopup();
    }
  };

  return (
    <Tab.Navigator
      tabBar={props => <ResponsiveTabBar {...props as any} />}
      screenOptions={{
        animation: "shift",
        headerShown: false,
        sceneStyle: isWebWide ? { paddingLeft: WEB_CONTENT_OFFSET, paddingRight: 16 } : undefined,
      }}
    >
      <Tab.Screen
        name="Home"
        component={AdminDashboard}
        options={{ tabBarLabel: 'Home' }}
      />
      <Tab.Screen
        name="Users"
        component={AdminManageTeachersScreen}
        listeners={{ tabPress: blockUnlessHome('Users') }}
        options={{ tabBarLabel: 'Users' }}
      />
      <Tab.Screen
        name="Approvals"
        component={ApprovalRequestsScreen}
        listeners={{ tabPress: blockUnlessHome('Approvals') }}
        options={{ tabBarLabel: 'Approvals' }}
      />
      <Tab.Screen
        name="Reports"
        component={AdminReportsScreen}
        listeners={{ tabPress: blockUnlessHome('Reports') }}
        options={{ tabBarLabel: 'Reports' }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        listeners={{ tabPress: blockUnlessHome('Profile') }}
        options={{ tabBarLabel: 'Profile' }}
      />
    </Tab.Navigator>
  );
};

export const AdminTabNavigator = () => {
  const { isDark } = useTheme();
  const c = useNeuColors(isDark);
  return (
    <Stack.Navigator
      screenLayout={desktopScreenLayout}
      screenOptions={{ animation: 'slide_from_right', headerShown: false, contentStyle: { backgroundColor: c.bg } }}
    >
      <Stack.Screen name="AdminMain" component={AdminTabBar} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="InviteTeacher" component={InviteTeacherScreen} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      <Stack.Screen name="ManageStudents" component={AdminManageStudentsScreen} />
      <Stack.Screen name="SubjectAssignment" component={AdminSubjectAssignmentScreen} />
      <Stack.Screen name="ActivityLogs" component={AdminActivityLogsScreen} />
      <Stack.Screen name="ClassView" component={ClassViewScreen} />
      <Stack.Screen name="EditorSettings" component={EditorSettingsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
};
