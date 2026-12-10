import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, useWindowDimensions } from 'react-native';
import { DrawerContentScrollView, createDrawerNavigator } from '@react-navigation/drawer';
import { BlurView } from 'expo-blur';
import {
    BookOpen, ClipboardList, FileText, Calendar,
    Sun, Moon, LogOut, ChevronDown, ChevronRight,
    Megaphone, LibraryBig, GraduationCap, Star, List, MessageSquare, Users, Presentation
} from 'lucide-react-native';
import { useAuthStore } from '../stores/authStore';
import { useUIStore } from '../stores/uiStore';
import { useTheme } from '../theme/ThemeContext';
import { classService } from '../services/dataService';
import { Class } from '../types';

// Placeholder for screens to be implemented
import { StudentDashboard } from '../screens/student/StudentDashboard';
import { StreamTab } from '../screens/class/tabs/StreamTab';
import { ChatTab } from '../screens/class/tabs/ChatTab';
import { PeopleTab } from '../screens/class/tabs/PeopleTab';
import { CalendarTab } from '../screens/class/tabs/CalendarTab';
import { ResourcesTab } from '../screens/class/tabs/ResourcesTab';
import { ExamModeTab } from '../screens/class/tabs/ExamModeTab';
import { AssessmentsTab } from '../screens/class/tabs/AssessmentsTab';
import { AssignmentsTab } from '../screens/class/tabs/AssignmentsTab';
import { StudentClassViewScreen } from '../screens/student/StudentClassViewScreen';
import { ProfileScreen } from '../screens/common/ProfileScreen';

const Drawer = createDrawerNavigator();

const CustomStudentDrawer = (props: any) => {
    const { navigation, state } = props;
    const { user, logout } = useAuthStore();
    const { showConfirm } = useUIStore();
    const { colors, isDark, toggleTheme } = useTheme();
    const [enrollments, setEnrollments] = useState<Class[]>([]);

    const confirmLogout = () => {
        showConfirm('Are you sure you want to log out?', logout, { title: 'Log Out', confirmLabel: 'Log Out', destructive: true });
    };

    // Accordion states
    const [expandedClasses, setExpandedClasses] = useState(true);
    const [expandedGeneral, setExpandedGeneral] = useState(false);
    const [expandedExam, setExpandedExam] = useState(false);

    // Extract current class context from route params if any
    const currentRoute = state.routes[state.index];
    const classId = currentRoute.params?.classId;
    const currentPath = currentRoute.name;

    useEffect(() => {
        classService.listForStudent().then(data => {
            setEnrollments(data || []);
        }).catch(err => console.log('Failed to fetch enrollments for drawer', err));
    }, []);

    const navigateTo = (screen: string, params?: any) => {
        navigation.navigate(screen, params);
    };

    const isActive = (screenName: string, checkClassId?: string) => {
        if (checkClassId && currentRoute.params?.classId !== checkClassId) return false;
        return currentRoute.name === screenName;
    };

    const renderNavItem = (label: string, icon: any, screen: string, params?: any, isSubItem = false) => {
        const active = isActive(screen, params?.classId);
        const IconComponent = icon;
        return (
            <TouchableOpacity
                key={screen + (params?.classId || '')}
                style={[
                    styles.navItem,
                    isSubItem && styles.subNavItem,
                    active && { backgroundColor: colors.brand + '20' }
                ]}
                onPress={() => navigateTo(screen, params)}
            >
                <IconComponent size={isSubItem ? 18 : 20} color={active ? colors.brand : colors.textSecondary} />
                <Text style={[
                    styles.navLabel,
                    { color: active ? colors.brand : colors.textSecondary },
                    isSubItem && styles.subNavLabel
                ]}>
                    {label}
                </Text>
            </TouchableOpacity>
        );
    };

    return (
        <BlurView intensity={isDark ? 40 : 80} tint={isDark ? "dark" : "light"} style={[styles.container, { backgroundColor: isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.5)' }]}>
            <DrawerContentScrollView {...props} contentContainerStyle={styles.scrollContent}>

                {/* Logo & App Name */}
                <View style={[styles.header, { borderBottomColor: colors.border }]}>
                    <View style={[styles.logoBox, { backgroundColor: colors.brand }]}>
                        <Text style={styles.logoText}>E</Text>
                    </View>
                    <Text style={[styles.appName, { color: colors.textPrimary }]}>Selaura</Text>
                </View>

                {/* Navigation Items */}
                <View style={styles.navSection}>

                    {/* Dashboard Header */}
                    <TouchableOpacity
                        style={[styles.navItem, isActive('StudentHome') && !classId && { backgroundColor: colors.brand + '20' }]}
                        onPress={() => navigateTo('StudentHome')}
                    >
                        <BookOpen size={20} color={isActive('StudentHome') && !classId ? colors.brand : colors.textSecondary} />
                        <Text style={[styles.navLabel, { color: isActive('StudentHome') && !classId ? colors.brand : colors.textSecondary }]}>Home</Text>
                    </TouchableOpacity>

                    {/* My Classes Header */}
                    <TouchableOpacity
                        style={[styles.navItem, { marginTop: 4 }]}
                        onPress={() => setExpandedClasses(!expandedClasses)}
                    >
                        <Presentation size={20} color={colors.textSecondary} />
                        <Text style={[styles.navLabel, { color: colors.textSecondary }]}>My Classes</Text>
                        {!classId && (
                            expandedClasses ?
                                <ChevronDown size={18} color={colors.textSecondary} /> :
                                <ChevronRight size={18} color={colors.textSecondary} />
                        )}
                    </TouchableOpacity>

                    {/* Class List (if not in a specific class) */}
                    {expandedClasses && enrollments.length > 0 && !classId && (
                        <View style={styles.accordionContent}>
                            {enrollments.map(cls => renderNavItem(
                                cls.subjects?.class_name || cls.subjects?.name || 'Class',
                                Presentation,
                                'ClassStream',
                                { classId: cls.subject_id },
                                true
                            ))}
                        </View>
                    )}

                    {/* General Main Nav items */}
                    {!classId && (
                        <>
                            <TouchableOpacity style={[styles.navItem, { marginTop: 4 }]} onPress={() => navigateTo('StudentHome')}>
                                <ClipboardList size={20} color={colors.textSecondary} />
                                <Text style={[styles.navLabel, { color: colors.textSecondary }]}>Assessments</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.navItem, { marginTop: 4 }]} onPress={() => navigateTo('StudentHome')}>
                                <FileText size={20} color={colors.textSecondary} />
                                <Text style={[styles.navLabel, { color: colors.textSecondary }]}>Assignments</Text>
                            </TouchableOpacity>
                        </>
                    )}

                    {/* Current Class Context Name */}
                    {classId && enrollments.length > 0 && (
                        <View style={styles.accordionContent}>
                            <TouchableOpacity
                                style={[styles.navItem, { backgroundColor: colors.brand + '15', borderRadius: 8, marginTop: 12 }]}
                                onPress={() => navigateTo('ClassOverview', { classId })}
                            >
                                <Presentation size={18} color={colors.brand} />
                                <Text style={[styles.navLabel, { color: colors.brand }]} numberOfLines={1}>
                                    {enrollments.find(e => e.subject_id === classId)?.subjects?.class_name || 'Current Class'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Class-Specific Features (Only visible when in a class context) */}
                    {classId && (
                        <View style={styles.classFeaturesSection}>
                            {/* General Accordion */}
                            <TouchableOpacity
                                style={styles.navItem}
                                onPress={() => {
                                    if (!expandedGeneral) {
                                        setExpandedGeneral(true);
                                        if (currentPath !== 'ClassStream') navigateTo('ClassStream', { classId });
                                    } else {
                                        setExpandedGeneral(false);
                                    }
                                }}
                            >
                                <Star size={20} color={colors.textSecondary} />
                                <Text style={[styles.navLabel, { color: colors.textSecondary }]}>General</Text>
                                {expandedGeneral ? <ChevronDown size={18} color={colors.textSecondary} /> : <ChevronRight size={18} color={colors.textSecondary} />}
                            </TouchableOpacity>

                            {expandedGeneral && (
                                <View style={styles.accordionContent}>
                                    {renderNavItem('Stream', Megaphone, 'ClassStream', { classId }, true)}
                                    {renderNavItem('Chat', MessageSquare, 'ClassChat', { classId }, true)}
                                    {renderNavItem('People', Users, 'ClassPeople', { classId }, true)}
                                    {renderNavItem('Calendar', Calendar, 'ClassCalendar', { classId }, true)}
                                    {renderNavItem('Resources', LibraryBig, 'ClassResources', { classId }, true)}

                                    {/* Exam Mode Accordion (Nested) */}
                                    <TouchableOpacity
                                        style={[styles.navItem, styles.subNavItem]}
                                        onPress={() => setExpandedExam(!expandedExam)}
                                    >
                                        <GraduationCap size={18} color={colors.textSecondary} />
                                        <Text style={[styles.navLabel, styles.subNavLabel, { color: colors.textSecondary }]}>Exam ai</Text>
                                        {expandedExam ? <ChevronDown size={16} color={colors.textSecondary} /> : <ChevronRight size={16} color={colors.textSecondary} />}
                                    </TouchableOpacity>

                                    {expandedExam && (
                                        <View style={{ paddingLeft: 16 }}>
                                            {renderNavItem('Spaces', List, 'ClassExamSpaces', { classId }, true)}
                                            {renderNavItem('Important Topics', Star, 'ClassExamTopics', { classId }, true)}
                                        </View>
                                    )}
                                </View>
                            )}

                            {renderNavItem('Assessments', ClipboardList, 'ClassAssessments', { classId })}
                            {renderNavItem('Assignments', FileText, 'ClassAssignments', { classId })}
                        </View>
                    )}

                </View>

            </DrawerContentScrollView>

            {/* Bottom User Section */}
            <View style={[styles.bottomSection, { borderTopColor: colors.border }]}>
                <TouchableOpacity
                    style={styles.userInfo}
                    onPress={() => navigateTo('StudentProfile')}
                >
                    <View style={[styles.avatar, { backgroundColor: colors.brand }]}>
                        <Text style={styles.avatarText}>{user?.full_name?.charAt(0)?.toUpperCase() || 'S'}</Text>
                    </View>
                    <View style={styles.userDetails}>
                        <Text style={[styles.userName, { color: colors.textPrimary }]} numberOfLines={1}>{user?.full_name}</Text>
                        <Text style={[styles.userRole, { color: colors.textMuted }]}>View Profile</Text>
                    </View>
                </TouchableOpacity>

                <View style={styles.bottomActions}>
                    <TouchableOpacity onPress={toggleTheme} style={[styles.iconBtn, { borderColor: colors.border }]}>
                        {isDark ? <Moon size={18} color={colors.textPrimary} /> : <Sun size={18} color={colors.textPrimary} />}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={confirmLogout} style={[styles.iconBtn, { borderColor: colors.border }]}>
                        <LogOut size={18} color={colors.error} />
                    </TouchableOpacity>
                </View>
            </View>
        </BlurView>
    );
};

export const StudentNavigator = () => {
    const { colors } = useTheme();
    const { width } = useWindowDimensions();
    const isLargeScreen = width >= 768;

    return (
        <Drawer.Navigator id="StudentClassDrawer"
            drawerContent={(props) => <CustomStudentDrawer {...props} />}
            screenOptions={{
                headerShown: !isLargeScreen,
                drawerType: isLargeScreen ? 'permanent' : 'slide',
                drawerStyle: { width: isLargeScreen ? 280 : '80%', backgroundColor: 'transparent' },
                headerStyle: { backgroundColor: colors.cardBg },
                headerTintColor: colors.textPrimary,
                sceneStyle: { backgroundColor: colors.bg }
            }}
        >
            <Drawer.Screen name="StudentHome" component={StudentDashboard} options={{ title: 'Student Space', headerShown: false }} />
            <Drawer.Screen name="StudentProfile" component={ProfileScreen} options={{ title: 'My Profile' }} />

            <Drawer.Screen name="ClassOverview" component={StudentClassViewScreen} options={{ title: 'Class Overview' }} />

            <Drawer.Screen name="ClassStream" options={{ title: 'Stream' }}>
                {({ route }) => {
                    const classId = typeof (route.params as any)?.classId === 'string'
                        ? (route.params as any).classId.trim()
                        : '';
                    return <StreamTab classId={classId} />;
                }}
            </Drawer.Screen>
            <Drawer.Screen name="ClassChat" options={{ title: 'Chat' }}>
                {({ route }) => <ChatTab classId={(route.params as any)?.classId} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassPeople" options={{ title: 'People' }}>
                {({ route }) => <PeopleTab classId={(route.params as any)?.classId} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassCalendar" options={{ title: 'Calendar' }}>
                {({ route }) => <CalendarTab classId={(route.params as any)?.classId} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassResources" options={{ title: 'Resources' }}>
                {({ route }) => <ResourcesTab classId={(route.params as any)?.classId} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassExamSpaces" options={{ title: 'Exam Spaces' }}>
                {({ route }) => <ExamModeTab classId={(route.params as any)?.classId} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassExamTopics" options={{ title: 'Important Topics' }}>
                {({ route }) => <ExamModeTab classId={(route.params as any)?.classId} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassAssessments" options={{ title: 'Assessments' }}>
                {({ route, navigation }) => <AssessmentsTab classId={(route.params as any)?.classId} navigation={navigation} />}
            </Drawer.Screen>
            <Drawer.Screen name="ClassAssignments" options={{ title: 'Assignments' }}>
                {({ route, navigation }) => <AssignmentsTab classId={(route.params as any)?.classId} navigation={navigation} />}
            </Drawer.Screen>

        </Drawer.Navigator>
    );
};

const styles = StyleSheet.create({
    container: { flex: 1, overflow: 'hidden' },
    scrollContent: { padding: 0 },
    header: {
        flexDirection: 'row', alignItems: 'center', padding: 20,
        borderBottomWidth: 1, gap: 12
    },
    logoBox: {
        width: 36, height: 36, borderRadius: 10,
        justifyContent: 'center', alignItems: 'center'
    },
    logoText: { color: '#fff', fontSize: 20, fontWeight: '900' },
    appName: { fontSize: 20, fontWeight: '800', letterSpacing: -0.5 },
    navSection: { paddingVertical: 12, paddingHorizontal: 16, gap: 4 },
    navItem: {
        flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12,
        borderRadius: 12, gap: 12
    },
    subNavItem: { paddingVertical: 10 },
    navLabel: { fontSize: 15, fontWeight: '600', flex: 1 },
    subNavLabel: { fontSize: 14, fontWeight: '500' },
    accordionContent: { paddingLeft: 12, gap: 2 },
    classFeaturesSection: { marginTop: 12, gap: 4 },
    bottomSection: {
        padding: 16, borderTopWidth: 1, gap: 12
    },
    userInfo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    avatar: {
        width: 36, height: 36, borderRadius: 10,
        justifyContent: 'center', alignItems: 'center'
    },
    avatarText: { color: '#fff', fontSize: 16, fontWeight: '700' },
    userDetails: { flex: 1 },
    userName: { fontSize: 14, fontWeight: '700' },
    userRole: { fontSize: 12 },
    bottomActions: { flexDirection: 'row', gap: 8 },
    iconBtn: {
        flex: 1, height: 40, borderRadius: 10, borderWidth: 1,
        justifyContent: 'center', alignItems: 'center'
    }
});
