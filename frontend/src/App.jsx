import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';

// Student
import StudentDashboard from './pages/student/StudentDashboard';
import AIQuizGenerator from './pages/student/AIQuizGenerator';
import AISummaryGenerator from './pages/student/AISummaryGenerator';
import AIFlashcardsGenerator from './pages/student/AIFlashcardsGenerator';
import Recommendations from './pages/student/Recommendations';
import CourseView from './pages/student/CourseView';
import ActivityHistory from './pages/student/ActivityHistory';

// Teacher
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import CourseManagement from './pages/teacher/CourseManagement';
import ResourceManagement from './pages/teacher/ResourceManagement';
import StudentTracking from './pages/teacher/StudentTracking';

// Admin
import AdminDashboard from './pages/admin/AdminDashboard';
import UserManagement from './pages/admin/UserManagement';
import CourseSupervision from './pages/admin/CourseSupervision';
import AISettings from './pages/admin/AISettings';

function AppLayout({ children }) {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col font-sans transition-colors duration-200">
      <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        {user && (
          <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        )}
        <main className={`flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto ${!user ? 'w-full' : ''}`}>
          {children}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppLayout>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Protected Shared Routes */}
              <Route element={<ProtectedRoute />}>
                <Route path="/profile" element={<Profile />} />
                <Route path="/courses" element={<CourseView />} />
              </Route>

              {/* Protected Apprenant (Student) Routes */}
              <Route element={<ProtectedRoute allowedRoles={['apprenant', 'admin']} />}>
                <Route path="/student/dashboard" element={<StudentDashboard />} />
                <Route path="/student/quiz" element={<AIQuizGenerator />} />
                <Route path="/student/summary" element={<AISummaryGenerator />} />
                <Route path="/student/flashcards" element={<AIFlashcardsGenerator />} />
                <Route path="/student/recommendations" element={<Recommendations />} />
                <Route path="/student/history" element={<ActivityHistory />} />
              </Route>

              {/* Protected Enseignant (Teacher) Routes */}
              <Route element={<ProtectedRoute allowedRoles={['enseignant', 'admin']} />}>
                <Route path="/teacher/dashboard" element={<TeacherDashboard />} />
                <Route path="/teacher/courses" element={<CourseManagement />} />
                <Route path="/teacher/resources" element={<ResourceManagement />} />
                <Route path="/teacher/tracking" element={<StudentTracking />} />
              </Route>

              {/* Protected Administrateur Routes */}
              <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/users" element={<UserManagement />} />
                <Route path="/admin/courses" element={<CourseSupervision />} />
                <Route path="/admin/ai-settings" element={<AISettings />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AppLayout>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
