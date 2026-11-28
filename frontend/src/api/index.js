import api from './client'

const d = (p) => p.then((r) => r.data)

export const authApi = {
  register: (b) => d(api.post('/auth/register/', b)),
  login: (b) => d(api.post('/auth/login/', b)),
  google: (credential, account_type) => d(api.post('/auth/google/', { credential, account_type })),
  resetRequest: (email) => d(api.post('/auth/password-reset/', { email })),
  resetConfirm: (b) => d(api.post('/auth/password-reset/confirm/', b)),
  me: () => d(api.get('/auth/me/')),
  updateMe: (b) => d(api.patch('/auth/me/', b)),
  getPreferences: () => d(api.get('/auth/me/preferences/')),
  savePreferences: (preferences) => d(api.put('/auth/me/preferences/', { preferences })),
  requestTeacher: (motivation) => d(api.post('/auth/teacher-requests/', { motivation })),
  myTeacherRequests: () => d(api.get('/auth/teacher-requests/')),
  changePassword: (b) => d(api.post('/auth/me/password/', b)),
  changeEmail: (b) => d(api.post('/auth/me/email/', b)),
  uploadAvatar: (file) => { const fd = new FormData(); fd.append('avatar', file); return d(api.post('/auth/me/avatar/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })) },
  removeAvatar: () => d(api.delete('/auth/me/avatar/')),
  deleteAccount: (password) => d(api.delete('/auth/me/', { data: { password } })),
  // admin
  users: (params) => d(api.get('/auth/admin/users/', { params })),
  createUser: (b) => d(api.post('/auth/admin/users/', b)),
  updateUser: (id, b) => d(api.patch(`/auth/admin/users/${id}/`, b)),
  deleteUser: (id) => d(api.delete(`/auth/admin/users/${id}/`)),
  userStats: () => d(api.get('/auth/admin/stats/')),
  teacherRequests: () => d(api.get('/auth/admin/teacher-requests/')),
  reviewTeacherRequest: (id, decision) => d(api.post(`/auth/admin/teacher-requests/${id}/review/`, { decision })),
}

export const learningApi = {
  meta: () => d(api.get('/learning/meta/', { params: { all: 1 } })),
  reportCourse: (id, b) => d(api.post(`/learning/courses/${id}/reports/`, b)),
  catalog: (params) => d(api.get('/learning/courses/', { params })),
  courseSummary: (id) => d(api.get(`/learning/courses/${id}/summary/`)),
  course: (id) => d(api.get(`/learning/courses/${id}/`)),
  enroll: (id) => d(api.post(`/learning/courses/${id}/enroll/`)),
  report: (id) => d(api.get(`/learning/courses/${id}/report/`)),
  myCourses: () => d(api.get('/learning/my/courses/')),
  mySummary: () => d(api.get('/learning/my/summary/')),
  myCertificates: () => d(api.get('/learning/my/certificates/')),
  verifyCertificate: (code) => d(api.get(`/learning/certificates/verify/${code}/`)),
  chapter: (id) => d(api.get(`/learning/chapters/${id}/`)),
  completeChapter: (id, time_spent_seconds) => d(api.post(`/learning/chapters/${id}/complete/`, { time_spent_seconds })),
  // enseignant / admin
  manageList: (params) => d(api.get('/learning/manage/courses/', { params })),
  manageGet: (id) => d(api.get(`/learning/manage/courses/${id}/`)),
  manageSave: (id, form) => {
    const cfg = { headers: { 'Content-Type': 'multipart/form-data' } }
    return d(id ? api.patch(`/learning/manage/courses/${id}/`, form, cfg) : api.post('/learning/manage/courses/', form, cfg))
  },
  manageDelete: (id) => d(api.delete(`/learning/manage/courses/${id}/`)),
  setStatus: (id, action) => d(api.post(`/learning/manage/courses/${id}/${action}/`)),
  addChapter: (courseId, b) => d(api.post(`/learning/manage/courses/${courseId}/chapters/`, b)),
  saveChapter: (id, b) => d(api.patch(`/learning/manage/chapters/${id}/`, b)),
  deleteChapter: (id) => d(api.delete(`/learning/manage/chapters/${id}/`)),
  uploadDocument: (courseId, file, chapter) => {
    const fd = new FormData()
    fd.append('file', file)
    if (chapter) fd.append('chapter', chapter)
    return d(api.post(`/learning/manage/courses/${courseId}/documents/`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }))
  },
  deleteDocument: (id) => d(api.delete(`/learning/manage/documents/${id}/`)),
  reindexDocument: (id) => d(api.post(`/learning/manage/documents/${id}/reindex/`)),
  adminStats: () => d(api.get('/learning/admin/stats/')),
  rejectCourse: (id, note) => d(api.post(`/learning/manage/courses/${id}/reject/`, { note })),
  reports: (status) => d(api.get('/learning/admin/reports/', { params: { status } })),
  updateReport: (id, b) => d(api.patch(`/learning/admin/reports/${id}/`, b)),
  domains: () => d(api.get('/learning/admin/domains/')),
  saveDomain: (id, b) => d(id ? api.patch(`/learning/admin/domains/${id}/`, b) : api.post('/learning/admin/domains/', b)),
  deleteDomain: (id) => d(api.delete(`/learning/admin/domains/${id}/`)),
  levels: () => d(api.get('/learning/admin/levels/')),
  saveLevel: (id, b) => d(api.patch(`/learning/admin/levels/${id}/`, b)),
  categories: () => d(api.get('/learning/admin/categories/')),
  saveCategory: (id, b) => d(id ? api.patch(`/learning/admin/categories/${id}/`, b) : api.post('/learning/admin/categories/', b)),
  deleteCategory: (id) => d(api.delete(`/learning/admin/categories/${id}/`)),
}

export const aiApi = {
  chat: (b) => d(api.post('/ai/chat', b)),
  conversations: (course_id) => d(api.get('/ai/conversations', { params: { course_id } })),
  conversation: (id) => d(api.get(`/ai/conversations/${id}`)),
  deleteConversation: (id) => d(api.delete(`/ai/conversations/${id}`)),
  courseAiSummary: (id) => d(api.post(`/ai/courses/${id}/summary`)),
  stats: () => d(api.get('/ai/admin/stats')),
}

export const quizApi = {
  generate: (chapter_id, kind = 'STANDARD') => d(api.post('/quiz/generate', { chapter_id, kind })),
  submit: (id, answers, duration_seconds) => d(api.post(`/quiz/${id}/submit`, { answers, duration_seconds })),
  remediation: (attemptId) => d(api.post(`/quiz/attempts/${attemptId}/remediation`)),
  history: (chapter_id) => d(api.get('/quiz/history', { params: { chapter_id } })),
  stats: () => d(api.get('/quiz/admin/stats')),
  courseReport: (courseId) => d(api.get(`/quiz/course-report/${courseId}`)),
}

export const recoApi = {
  mine: () => d(api.get('/reco/me')),
  stats: () => d(api.get('/reco/admin/stats')),
}

export const analyticsApi = {
  me: () => d(api.get('/analytics/me')),
  teacherOverview: () => d(api.get('/analytics/teacher/overview')),
  teacherCourse: (id) => d(api.get(`/analytics/teacher/courses/${id}`)),
  adminOverview: () => d(api.get('/analytics/admin/overview')),
  adminActivity: () => d(api.get('/analytics/admin/activity')),
}
