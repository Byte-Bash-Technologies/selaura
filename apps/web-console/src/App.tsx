import React, { useEffect, useState, useCallback } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { authStore, themeStore } from './store';
import './App.css';

import api from './api';
import { useFcm } from './lib/useFcm';
import Login from './pages/Login';
import Register from './pages/Register';
import StudentRegister from './pages/StudentRegister';
import HodJoin from './pages/HodJoin';
import TeacherJoin from './pages/TeacherJoin';
import PendingApproval from './pages/PendingApproval';
import InstitutionDash from './pages/InstitutionDash';
import DepartmentOverview from './pages/DepartmentOverview';
import YearOverview from './pages/YearOverview';
import ClassOverview from './pages/ClassOverview';
import SubjectWorkspace from './pages/SubjectWorkspace';
import InstitutionInsights from './pages/InstitutionInsights';
import InstitutionActivity from './pages/InstitutionActivity';
import UserDirectory from './pages/UserDirectory';
import UserProfile from './pages/UserProfile';
import AdminDash from './pages/AdminDash';
import ClassWizard from './pages/ClassWizard';
import InstitutionDocs from './pages/InstitutionDocs';
import AdminAssignmentDetails from './pages/AdminAssignmentDetails';
import AdminAssessmentDetails from './pages/AdminAssessmentDetails';
import InstitutionSubjects from './pages/InstitutionSubjects';
import InstitutionFeedback from './pages/InstitutionFeedback';
import InstitutionDepartments from './pages/InstitutionDepartments';

import TeacherAssessmentCreate from './pages/TeacherAssessmentCreate';
import TeacherAssessmentAnalytics from './pages/TeacherAssessmentAnalytics';
import ExamView from './pages/ExamView';
import AssessmentView from './pages/AssessmentView';
import StudentJoin from './pages/StudentJoin';
import TeacherAssignmentCreate from './pages/TeacherAssignmentCreate';
import TeacherAssignmentDetails from './pages/TeacherAssignmentDetails';
import StudentAssignmentSubmit from './pages/StudentAssignmentSubmit';
import TeacherClassView from './pages/TeacherClassView';
import TeacherClassEdit from './pages/TeacherClassEdit';
import StudentClassView from './pages/StudentClassView';
import StudentClasses from './pages/StudentClasses';
import TeacherClasses from './pages/TeacherClasses';
import TeacherAssessmentsList from './pages/TeacherAssessmentsList';
import TeacherAssignmentsList from './pages/TeacherAssignmentsList';
import StudentAssignmentsList from './pages/StudentAssignmentsList';
import StudentAssessmentsList from './pages/StudentAssessmentsList';
import ApprovalRequests from './pages/ApprovalRequests';
import TeacherGeneral from './pages/TeacherGeneral';
import GeneralStream from './pages/GeneralStream';
import GeneralPeople from './pages/GeneralPeople';
import GeneralCalendar from './pages/GeneralCalendar';
import GeneralResources from './pages/GeneralResources';
import ExamModeDashboard from './pages/ExamModeDashboard';
import ExamSpaceDetails from './pages/ExamSpaceDetails';
import TeacherNavbarDesktop from './components/TeacherNavbarDesktop';
import StudentNavbarDesktop from './components/StudentNavbarDesktop';
import InstitutionNavbarDesktop from './components/InstitutionNavbarDesktop';
import AdminNavbarDesktop from './components/AdminNavbarDesktop';
import { SchedulingDashboard } from './components/ui/scheduling';
import { ClassChat } from './pages/ClassChat';
import IOSAlert from './components/ui/IOSAlert';
import PageSkeleton from './components/ui/PageSkeleton';
import { useDelayedLoading } from './hooks/useDelayedLoading';
import ApprovalGate from './components/ApprovalGate';
import { uiStore } from './store';
import WelcomeScreen from './components/ui/WelcomeScreen';

import SuperAdminNavbarDesktop from './components/SuperAdminNavbarDesktop';
import SuperAdminDash from './pages/super-admin/SuperAdminDash';
import SuperAdminInstitutions from './pages/super-admin/SuperAdminInstitutions';
import SuperAdminInstitutionView from './pages/super-admin/SuperAdminInstitutionView';
import SuperAdminUsers from './pages/super-admin/SuperAdminUsers';
import SuperAdminDepartments from './pages/super-admin/SuperAdminDepartments';
import SuperAdminSubjects from './pages/super-admin/SuperAdminSubjects';
import SuperAdminDSA from './pages/super-admin/SuperAdminDSA';
import SuperAdminContests from './pages/super-admin/SuperAdminContests';
import SuperAdminAptitudeContent from './pages/super-admin/SuperAdminAptitudeContent';
import ContestEditor from './pages/super-admin/ContestEditor';
import DSAProblemEditor from './pages/super-admin/DSAProblemEditor';
import DSAInsights from './pages/DSAInsights';
import DSAStudentDetail from './pages/DSAStudentDetail';
import Settings from './pages/Settings';

const roleHome: Record<string, string> = {
  super_admin: '/super-admin',
  institution: '/institution',
  admin: '/admin',
  teacher: '/teacher',
  student: '/student',
};

function roleHomePath(role?: string | null) {
  if (!role) return '/login';
  return roleHome[role] || `/${role}`;
}

function ProtectedRoute({ children, role }: { children: React.ReactNode; role: string }) {
  const { user, logout } = authStore();
  if (!user) return <Navigate to="/login" />;

  if (user.status === 'rejected') {
    logout();
    return <Navigate to="/pending-approval" replace />;
  }

  if (user.status === 'pending') {
    return <Navigate to={`/${user.role}`} replace />;
  }

  if (user.role === 'teacher' || user.role === 'student') {
    return (
      <div className="card animate-fade-in" style={{ margin: '40px auto', maxWidth: '500px', textAlign: 'center', border: '1px solid var(--error)' }}>
        <h3 style={{ color: 'var(--error)', marginBottom: '12px' }}>App Access Only</h3>
        <p>Web access for teachers and students has been disabled. Please use the dedicated mobile app.</p>
        <button className="btn-secondary" style={{ marginTop: '20px' }} onClick={() => { logout(); window.location.href = '/login'; }}>Logout</button>
      </div>
    );
  }


  if (user.role !== role) {
    return (
      <div className="card animate-fade-in" style={{ margin: '40px auto', maxWidth: '500px', textAlign: 'center', border: '1px solid var(--error)' }}>
        <h3 style={{ color: 'var(--error)', marginBottom: '12px' }}>Access Denied</h3>
        <p>You do not have permission to view this page.</p>
        <button className="btn-secondary" style={{ marginTop: '20px' }} onClick={() => window.history.back()}>Go Back</button>
      </div>
    );
  }
  return children;
}

function AppRoutes() {
  const { user } = authStore();

  return (
    <Routes>
      <Route path="/" element={user ? <Navigate to={roleHomePath(user.role)} replace /> : <Navigate to="/login" replace />} />
      <Route path="/login" element={user ? <Navigate to={roleHomePath(user.role)} replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to={roleHomePath(user.role)} replace /> : <Navigate to="/login?mode=register&type=inst" replace />} />
      <Route path="/student-register" element={user ? <Navigate to={roleHomePath(user.role)} replace /> : <StudentRegister />} />
      <Route path="/hod-join" element={user ? <Navigate to={roleHomePath(user.role)} replace /> : <Navigate to="/login?mode=register&type=hod" replace />} />
      <Route path="/teacher-join" element={<TeacherJoin />} />
      <Route path="/pending-approval" element={<PendingApproval />} />
      <Route path="/join/:subjectId" element={<StudentJoin />} />

      <Route path="/super-admin" element={<ProtectedRoute role="super_admin"><SuperAdminDash /></ProtectedRoute>} />
      <Route path="/super-admin/institutions" element={<ProtectedRoute role="super_admin"><SuperAdminInstitutions /></ProtectedRoute>} />
      <Route path="/super-admin/institutions/:id" element={<ProtectedRoute role="super_admin"><SuperAdminInstitutionView /></ProtectedRoute>} />
      <Route path="/super-admin/users" element={<ProtectedRoute role="super_admin"><SuperAdminUsers /></ProtectedRoute>} />
      <Route path="/super-admin/departments" element={<ProtectedRoute role="super_admin"><SuperAdminDepartments /></ProtectedRoute>} />
      <Route path="/super-admin/subjects" element={<ProtectedRoute role="super_admin"><SuperAdminSubjects /></ProtectedRoute>} />
      <Route path="/super-admin/dsa" element={<ProtectedRoute role="super_admin"><SuperAdminDSA /></ProtectedRoute>} />
      <Route path="/super-admin/contests" element={<ProtectedRoute role="super_admin"><SuperAdminContests /></ProtectedRoute>} />
      <Route path="/super-admin/aptitude-content" element={<ProtectedRoute role="super_admin"><SuperAdminAptitudeContent /></ProtectedRoute>} />
      <Route path="/super-admin/contests/new" element={<ProtectedRoute role="super_admin"><ContestEditor /></ProtectedRoute>} />
      <Route path="/super-admin/contests/:type/:id/edit" element={<ProtectedRoute role="super_admin"><ContestEditor /></ProtectedRoute>} />
      <Route path="/super-admin/dsa/problems/:id" element={<ProtectedRoute role="super_admin"><DSAProblemEditor /></ProtectedRoute>} />
      <Route path="/super-admin/dsa/insights" element={<ProtectedRoute role="super_admin"><DSAInsights /></ProtectedRoute>} />
      <Route path="/super-admin/dsa/student/:id" element={<ProtectedRoute role="super_admin"><DSAStudentDetail /></ProtectedRoute>} />
      <Route path="/super-admin/settings" element={<ProtectedRoute role="super_admin"><Settings /></ProtectedRoute>} />

      <Route path="/institution" element={<ProtectedRoute role="institution"><InstitutionDash /></ProtectedRoute>} />
      <Route path="/institution/directory" element={<ProtectedRoute role="institution"><UserDirectory /></ProtectedRoute>} />
      <Route path="/institution/user/:id" element={<ProtectedRoute role="institution"><UserProfile /></ProtectedRoute>} />
      <Route path="/institution/insights" element={<ProtectedRoute role="institution"><InstitutionInsights /></ProtectedRoute>} />
      <Route path="/institution/feedback" element={<ProtectedRoute role="institution"><InstitutionFeedback /></ProtectedRoute>} />
      <Route path="/institution/activity" element={<ProtectedRoute role="institution"><InstitutionActivity /></ProtectedRoute>} />
      <Route path="/institution/department/:id" element={<ProtectedRoute role="institution"><DepartmentOverview /></ProtectedRoute>} />
      <Route path="/institution/year/:id" element={<ProtectedRoute role="institution"><YearOverview /></ProtectedRoute>} />
      <Route path="/institution/class/:id" element={<ProtectedRoute role="institution"><ClassOverview /></ProtectedRoute>} />
      <Route path="/institution/subject/:id" element={<ProtectedRoute role="institution"><SubjectWorkspace /></ProtectedRoute>} />
      <Route path="/institution/subjects" element={<ProtectedRoute role="institution"><InstitutionSubjects /></ProtectedRoute>} />
      <Route path="/institution/departments" element={<ProtectedRoute role="institution"><InstitutionDepartments /></ProtectedRoute>} />
      <Route path="/institution/docs" element={<ProtectedRoute role="institution"><InstitutionDocs /></ProtectedRoute>} />
      <Route path="/institution/dsa" element={<ProtectedRoute role="institution"><DSAInsights /></ProtectedRoute>} />
      <Route path="/institution/dsa/student/:id" element={<ProtectedRoute role="institution"><DSAStudentDetail /></ProtectedRoute>} />
      <Route path="/institution/settings" element={<ProtectedRoute role="institution"><Settings /></ProtectedRoute>} />

      <Route path="/admin" element={<ProtectedRoute role="admin"><AdminDash /></ProtectedRoute>} />
      <Route path="/admin/approvals" element={<ProtectedRoute role="admin"><ApprovalRequests /></ProtectedRoute>} />
      <Route path="/admin/department/:id" element={<ProtectedRoute role="admin"><DepartmentOverview /></ProtectedRoute>} />
      <Route path="/admin/directory" element={<ProtectedRoute role="admin"><UserDirectory /></ProtectedRoute>} />
      <Route path="/admin/user/:id" element={<ProtectedRoute role="admin"><UserProfile /></ProtectedRoute>} />
      <Route path="/admin/insights" element={<ProtectedRoute role="admin"><InstitutionInsights /></ProtectedRoute>} />
      <Route path="/admin/activity" element={<ProtectedRoute role="admin"><InstitutionActivity /></ProtectedRoute>} />
      <Route path="/admin/year/:id" element={<ProtectedRoute role="admin"><YearOverview /></ProtectedRoute>} />
      <Route path="/admin/class/:id" element={<ProtectedRoute role="admin"><ClassOverview /></ProtectedRoute>} />
      <Route path="/admin/subject/:id" element={<ProtectedRoute role="admin"><SubjectWorkspace /></ProtectedRoute>} />
      <Route path="/admin/subjects" element={<ProtectedRoute role="admin"><InstitutionSubjects /></ProtectedRoute>} />
      <Route path="/admin/subject/:classId/assignments/:id" element={<ProtectedRoute role="admin"><AdminAssignmentDetails /></ProtectedRoute>} />
      <Route path="/admin/subject/:classId/assessments/:id" element={<ProtectedRoute role="admin"><AdminAssessmentDetails /></ProtectedRoute>} />
      <Route path="/admin/docs" element={<ProtectedRoute role="admin"><InstitutionDocs /></ProtectedRoute>} />
      <Route path="/admin/dsa" element={<ProtectedRoute role="admin"><DSAInsights /></ProtectedRoute>} />
      <Route path="/admin/dsa/student/:id" element={<ProtectedRoute role="admin"><DSAStudentDetail /></ProtectedRoute>} />
      <Route path="/admin/settings" element={<ProtectedRoute role="admin"><Settings /></ProtectedRoute>} />
      <Route path="/teacher" element={<Navigate to="/teacher/classes" replace />} />
      <Route path="/teacher/user/:id" element={<ProtectedRoute role="teacher"><UserProfile /></ProtectedRoute>} />
      <Route path="/teacher/general" element={<ProtectedRoute role="teacher"><TeacherGeneral /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId" element={<ProtectedRoute role="teacher"><TeacherGeneral /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/stream" element={<ProtectedRoute role="teacher"><GeneralStream /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/chat" element={<ProtectedRoute role="teacher"><ClassChat /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/people" element={<ProtectedRoute role="teacher"><GeneralPeople /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/calendar" element={<ProtectedRoute role="teacher"><GeneralCalendar /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/resources" element={<ProtectedRoute role="teacher"><GeneralResources /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/exam-mode" element={<ProtectedRoute role="teacher"><ExamModeDashboard /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/exam-mode/:examSpaceId" element={<ProtectedRoute role="teacher"><ExamSpaceDetails /></ProtectedRoute>} />
      <Route path="/teacher/classes" element={<ProtectedRoute role="teacher"><TeacherClasses /></ProtectedRoute>} />
      <Route path="/teacher/classes/new" element={<ProtectedRoute role="teacher"><ClassWizard /></ProtectedRoute>} />
      <Route path="/teacher/classes/:id/edit" element={<ProtectedRoute role="teacher"><TeacherClassEdit /></ProtectedRoute>} />
      <Route path="/teacher/classes/:id" element={<ProtectedRoute role="teacher"><TeacherClassView /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assessments" element={<ProtectedRoute role="teacher"><TeacherAssessmentsList /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/scheduling" element={<ProtectedRoute role="teacher"><SchedulingDashboard /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assignments" element={<ProtectedRoute role="teacher"><TeacherAssignmentsList /></ProtectedRoute>} />
      <Route path="/teacher/dsa" element={<ProtectedRoute role="teacher"><DSAInsights /></ProtectedRoute>} />
      <Route path="/teacher/dsa/student/:id" element={<ProtectedRoute role="teacher"><DSAStudentDetail /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/dsa" element={<ProtectedRoute role="teacher"><DSAInsights /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/dsa/student/:id" element={<ProtectedRoute role="teacher"><DSAStudentDetail /></ProtectedRoute>} />
      <Route path="/student" element={<ProtectedRoute role="student"><StudentClasses /></ProtectedRoute>} />
      <Route path="/student/user/:id" element={<ProtectedRoute role="student"><UserProfile /></ProtectedRoute>} />
      <Route path="/student/classes" element={<ProtectedRoute role="student"><StudentClasses /></ProtectedRoute>} />
      <Route path="/student/classes/:id" element={<ProtectedRoute role="student"><StudentClassView /></ProtectedRoute>} />
      <Route path="/student/general/:classId/stream" element={<ProtectedRoute role="student"><GeneralStream /></ProtectedRoute>} />
      <Route path="/student/general/:classId/chat" element={<ProtectedRoute role="student"><ClassChat /></ProtectedRoute>} />
      <Route path="/student/general/:classId/people" element={<ProtectedRoute role="student"><GeneralPeople /></ProtectedRoute>} />
      <Route path="/student/general/:classId/calendar" element={<ProtectedRoute role="student"><GeneralCalendar /></ProtectedRoute>} />
      <Route path="/student/general/:classId/resources" element={<ProtectedRoute role="student"><GeneralResources /></ProtectedRoute>} />
      <Route path="/student/general/:classId/exam-mode" element={<ProtectedRoute role="student"><ExamModeDashboard /></ProtectedRoute>} />
      <Route path="/student/general/:classId/exam-mode/:examSpaceId" element={<ProtectedRoute role="student"><ExamSpaceDetails /></ProtectedRoute>} />
      <Route path="/student/general/:classId/assignments" element={<ProtectedRoute role="student"><StudentAssignmentsList /></ProtectedRoute>} />
      <Route path="/student/general/:classId/assessments" element={<ProtectedRoute role="student"><StudentAssessmentsList /></ProtectedRoute>} />

      <Route path="/student/exam/:id" element={<ProtectedRoute role="student"><ExamView /></ProtectedRoute>} />
      <Route path="/student/assessment/:id" element={<ProtectedRoute role="student"><AssessmentView /></ProtectedRoute>} />
      <Route path="/student/general/:classId/assessment/:id" element={<ProtectedRoute role="student"><AssessmentView /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assessments/create" element={<ProtectedRoute role="teacher"><TeacherAssessmentCreate /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assessments/:id/edit" element={<ProtectedRoute role="teacher"><TeacherAssessmentCreate /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assessments/:id/analytics" element={<ProtectedRoute role="teacher"><TeacherAssessmentAnalytics /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assignments/create" element={<ProtectedRoute role="teacher"><TeacherAssignmentCreate /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assignments/:id/edit" element={<ProtectedRoute role="teacher"><TeacherAssignmentCreate /></ProtectedRoute>} />
      <Route path="/teacher/general/:classId/assignments/:id" element={<ProtectedRoute role="teacher"><TeacherAssignmentDetails /></ProtectedRoute>} />
      <Route path="/teacher/assignment/:id" element={<ProtectedRoute role="teacher"><TeacherAssignmentDetails /></ProtectedRoute>} />
      <Route path="/teacher/assessment/:id" element={<ProtectedRoute role="teacher"><TeacherAssessmentAnalytics /></ProtectedRoute>} />
      <Route path="/teacher/exam/:id" element={<ProtectedRoute role="teacher"><ExamView /></ProtectedRoute>} />
      <Route path="/teacher/settings" element={<ProtectedRoute role="teacher"><Settings /></ProtectedRoute>} />
      <Route path="/student/assignment/:id" element={<ProtectedRoute role="student"><StudentAssignmentSubmit /></ProtectedRoute>} />
      <Route path="/student/settings" element={<ProtectedRoute role="student"><Settings /></ProtectedRoute>} />
      <Route path="/student/general/:classId/assignment/:id" element={<ProtectedRoute role="student"><StudentAssignmentSubmit /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/login" />} />
    </Routes>
  );
}

export default function App() {
  const { user, setAuth, logout } = authStore();
  const { theme } = themeStore();
  const { showAlert } = uiStore();
  const [authResolved, setAuthResolved] = useState(!!user);
  const showAuthSkeleton = useDelayedLoading(!authResolved);
  const [localHasSeen, setLocalHasSeen] = useState(false);
  const [isInitialAuth] = useState(!!user);

  useEffect(() => {
    if (!user) {
      setLocalHasSeen(false);
    }
  }, [user]);

  const showWelcome = !!user && !sessionStorage.getItem('hasSeenWelcome') && !localHasSeen;

  const handleWelcomeComplete = () => {
    sessionStorage.setItem('hasSeenWelcome', 'true');
    setLocalHasSeen(true);
  };

  useEffect(() => {
    // Override native window.alert globally
    const originalAlert = window.alert;
    window.alert = (message?: any) => {
      showAlert(String(message));
    };
    return () => {
      window.alert = originalAlert; // cleanup on unmount
    };
  }, [showAlert]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const loadSession = async () => {
      const { token } = authStore.getState();

      // No persisted session: skip the /auth/me round-trip entirely
      // (it can only 401 and spams the console on the login page).
      if (!token) {
        setAuthResolved(true);
        return;
      }

      try {
        const res = await api.get('/auth/me');
        if (res.data?.user) {
            const newToken = res.data.user.accessToken || token;
            setAuth(res.data.user, newToken);
        }
      } catch (err: any) {
        console.error("Auth error details:", err.response?.data || err);
        if (token && (err.response?.status === 401 || err.response?.status === 403)) {
          logout();
        }
      } finally {
        setAuthResolved(true);
      }
    };

    loadSession();
  }, [logout, setAuth]);

  const handleForegroundFcm = useCallback((payload: any) => {
    const { title, body } = payload.notification || {};
    if (title && 'Notification' in window && window.Notification.permission === 'granted') {
      new window.Notification(title, { body: body || '', icon: '/favicon.svg' });
    }
  }, []);

  useFcm(user?.id, handleForegroundFcm);

  if (!authResolved) {
    if (!showAuthSkeleton) return null;
    return (
      <div style={{ height: '100dvh', backgroundColor: 'var(--bg-primary)' }}>
        <PageSkeleton />
      </div>
    );
  }

  const isTeacher = user?.role === 'teacher';

  return (
    <BrowserRouter>
      <IOSAlert />
      <ApprovalGate />
      {showWelcome && <WelcomeScreen onComplete={handleWelcomeComplete} />}
      <div style={{ minHeight: 'var(--dvh-100, 100dvh)', display: 'flex', flexDirection: 'column', color: 'var(--text-primary)' }}>
        {!user ? (
          <main>
            <AppRoutes />
          </main>
        ) : isTeacher ? (
          <>
            <div className="drawer-nav-wrapper" style={{ position: 'relative', zIndex: 9999 }}>
              <TeacherNavbarDesktop />
            </div>
            <main className="teacher-main">
              <AppRoutes />
            </main>
          </>
        ) : user.role === 'institution' ? (
          <>
            <div className="drawer-nav-wrapper" style={{ position: 'relative', zIndex: 9999 }}>
              <InstitutionNavbarDesktop />
            </div>
            <main className="institution-main">
              <AppRoutes />
            </main>
          </>
        ) : user.role === 'super_admin' ? (
          <>
            <div className="drawer-nav-wrapper" style={{ position: 'relative', zIndex: 9999 }}>
              <SuperAdminNavbarDesktop />
            </div>
            <main className="admin-main">
              <AppRoutes />
            </main>
          </>
        ) : user.role === 'admin' ? (
          <>
            <div className="drawer-nav-wrapper" style={{ position: 'relative', zIndex: 9999 }}>
              <AdminNavbarDesktop />
            </div>
            <main className="admin-main">
              <AppRoutes />
            </main>
          </>
        ) : (
          <>
            <div className="drawer-nav-wrapper" style={{ position: 'relative', zIndex: 9999 }}>
              <StudentNavbarDesktop />
            </div>
            <main className="student-main">
              <AppRoutes />
            </main>
          </>
        )}
      </div>
    </BrowserRouter>
  );
}
