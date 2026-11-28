import api from './client'

const d = (p) => p.then((r) => r.data)

export const authApi = {
  register: (b) => d(api.post('/auth/register/', b)),
  login: (b) => d(api.post('/auth/login/', b)),
  google: (credential) => d(api.post('/auth/google/', { credential })),
  resetRequest: (email) => d(api.post('/auth/password-reset/', { email })),
  resetConfirm: (b) => d(api.post('/auth/password-reset/confirm/', b)),
  me: () => d(api.get('/auth/me/')),
  updateMe: (b) => d(api.patch('/auth/me/', b)),
  getPreferences: () => d(api.get('/auth/me/preferences/')),
  savePreferences: (preferences) => d(api.put('/auth/me/preferences/', { preferences })),
  requestTeacher: (motivation) => d(api.post('/auth/teacher-requests/', { motivation })),
  myTeacherRequests: () => d(api.get('/auth/teacher-requests/')),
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
  meta: () => d(api.get('/learning/meta/')),
  catalog: (params) => d(api.get('/learning/courses/', { params })),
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
}

export const aiApi = {
  chat: (b) => d(api.post('/ai/chat', b)),
  conversations: (course_id) => d(api.get('/ai/conversations', { params: { course_id } })),
  conversation: (id) => d(api.get(`/ai/conversations/${id}`)),
  deleteConversation: (id) => d(api.delete(`/ai/conversations/${id}`)),
  courseSummary: (id) => d(api.post(`/ai/courses/${id}/summary`)),
  stats: () => d(api.get('/ai/admin/stats')),
}

export const quizApi = {
  generate: (chapter_id, kind = 'STANDARD') => d(api.post('/quiz/generate', { chapter_id, kind })),
  submit: (id, answers, duration_seconds) => d(api.post(`/quiz/${id}/submit`, { answers, duration_seconds })),
  remediation: (attemptId) => d(api.post(`/quiz/attempts/${attemptId}/remediation`)),
  history: (chapter_id) => d(api.get('/quiz/history', { params: { chapter_id } })),
  stats: () => d(api.get('/quiz/admin/stats')),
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
}
