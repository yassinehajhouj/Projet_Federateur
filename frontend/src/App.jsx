import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import AdminAI from './pages/admin/AdminAI'
import AdminDashboard from './pages/admin/AdminDashboard'
import AdminActivity from './pages/admin/AdminActivity'
import AdminReports from './pages/admin/AdminReports'
import AdminTaxonomy from './pages/admin/AdminTaxonomy'
import AdminUsers from './pages/admin/AdminUsers'
import ForgotPassword from './pages/auth/ForgotPassword'
import Login from './pages/auth/Login'
import Register from './pages/auth/Register'
import ResetPassword from './pages/auth/ResetPassword'
import Profile from './pages/Profile'
import Catalog from './pages/student/Catalog'
import { CertificateList, CertificateView } from './pages/student/Certificates'
import ChapterView from './pages/student/ChapterView'
import CourseDetail from './pages/student/CourseDetail'
import Dashboard from './pages/student/Dashboard'
import MyCourses from './pages/student/MyCourses'
import Onboarding from './pages/student/Onboarding'
import CourseEditor from './pages/teacher/CourseEditor'
import CourseStats from './pages/teacher/CourseStats'
import ManageCourses from './pages/teacher/ManageCourses'
import TeacherDashboard from './pages/teacher/TeacherDashboard'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      {/* Première connexion : formulaire de personnalisation obligatoire */}
      <Route element={<ProtectedRoute roles={['USER']} />}>
        <Route path="/onboarding" element={<Onboarding />} />
      </Route>

      {/* Espace apprenant */}
      <Route element={<ProtectedRoute roles={['USER']} />}>
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/catalog" element={<Catalog />} />
          <Route path="/my-courses" element={<MyCourses />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/courses/:courseId/chapters/:chapterId" element={<ChapterView />} />
          <Route path="/certificates" element={<CertificateList />} />
          <Route path="/certificates/:code" element={<CertificateView />} />
        </Route>
      </Route>

      {/* Espace enseignant */}
      <Route element={<ProtectedRoute roles={['TEACHER']} />}>
        <Route element={<Layout />}>
          <Route path="/teacher" element={<TeacherDashboard />} />
          <Route path="/teacher/courses" element={<ManageCourses />} />
          <Route path="/teacher/courses/new" element={<CourseEditor />} />
          <Route path="/teacher/courses/:id" element={<CourseEditor />} />
          <Route path="/teacher/courses/:id/stats" element={<CourseStats />} />
        </Route>
      </Route>

      {/* Espace administrateur */}
      <Route element={<ProtectedRoute roles={['ADMIN']} />}>
        <Route element={<Layout />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/courses" element={<ManageCourses />} />
          <Route path="/admin/courses/new" element={<CourseEditor />} />
          <Route path="/admin/courses/:id" element={<CourseEditor />} />
          <Route path="/admin/courses/:id/stats" element={<CourseStats />} />
          <Route path="/admin/ai" element={<AdminAI />} />
          <Route path="/admin/taxonomy" element={<AdminTaxonomy />} />
          <Route path="/admin/reports" element={<AdminReports />} />
          <Route path="/admin/activity" element={<AdminActivity />} />
        </Route>
      </Route>

      {/* Profil : tous les rôles connectés */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route path="/profile" element={<Profile />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
