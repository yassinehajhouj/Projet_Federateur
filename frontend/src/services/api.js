const API_BASE = '/api';

function getAuthHeader() {
  const token = localStorage.getItem('learntae_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handleResponse(response) {
  if (!response.ok) {
    let errorMsg = 'Une erreur est survenue';
    try {
      const errData = await response.json();
      errorMsg = errData.detail || errData.message || JSON.stringify(errData);
    } catch (e) {
      errorMsg = response.statusText || `Erreur ${response.status}`;
    }
    throw new Error(errorMsg);
  }
  return response.json();
}

export const api = {
  // Auth
  async login(email, password) {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return handleResponse(res);
  },

  async register(userData) {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });
    return handleResponse(res);
  },

  async getMe() {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async updateProfile(profileData) {
    const res = await fetch(`${API_BASE}/auth/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(profileData),
    });
    return handleResponse(res);
  },

  async uploadAvatar(file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/auth/avatar`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: formData,
    });
    return handleResponse(res);
  },

  // Courses
  async getCourses(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/courses${query ? '?' + query : ''}`);
    return handleResponse(res);
  },

  async getCourse(id) {
    const res = await fetch(`${API_BASE}/courses/${id}`);
    return handleResponse(res);
  },

  async createCourse(courseData) {
    const res = await fetch(`${API_BASE}/courses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(courseData),
    });
    return handleResponse(res);
  },

  async updateCourse(id, courseData) {
    const res = await fetch(`${API_BASE}/courses/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(courseData),
    });
    return handleResponse(res);
  },

  async deleteCourse(id) {
    const res = await fetch(`${API_BASE}/courses/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async enrollCourse(id) {
    const res = await fetch(`${API_BASE}/courses/${id}/enroll`, {
      method: 'POST',
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  // Resources
  async getResources(params = {}) {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/resources${query ? '?' + query : ''}`);
    return handleResponse(res);
  },

  async createResource(formData) {
    const res = await fetch(`${API_BASE}/resources`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: formData,
    });
    return handleResponse(res);
  },

  async deleteResource(id) {
    const res = await fetch(`${API_BASE}/resources/${id}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  // AI Generation
  async generateQuiz(formData) {
    const res = await fetch(`${API_BASE}/ai/quiz/generate`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: formData,
    });
    return handleResponse(res);
  },

  async submitQuiz(quizId, answers) {
    const res = await fetch(`${API_BASE}/ai/quiz/${quizId}/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ quiz_id: quizId, answers }),
    });
    return handleResponse(res);
  },

  async getQuiz(id) {
    const res = await fetch(`${API_BASE}/ai/quiz/${id}`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async generateSummary(formData) {
    const res = await fetch(`${API_BASE}/ai/summary/generate`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: formData,
    });
    return handleResponse(res);
  },

  async getSummary(id) {
    const res = await fetch(`${API_BASE}/ai/summary/${id}`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async generateFlashcards(formData) {
    const res = await fetch(`${API_BASE}/ai/flashcards/generate`, {
      method: 'POST',
      headers: getAuthHeader(),
      body: formData,
    });
    return handleResponse(res);
  },

  async getFlashcards(id) {
    const res = await fetch(`${API_BASE}/ai/flashcards/${id}`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async ragChat(message, docContext = '') {
    const res = await fetch(`${API_BASE}/ai/rag/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ message, doc_context: docContext }),
    });
    return handleResponse(res);
  },

  // Recommendations
  async getRecommendationCourses() {
    const res = await fetch(`${API_BASE}/recommendations/courses`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async getRecommendedResources(courseId, level) {
    const res = await fetch(`${API_BASE}/recommendations/resources?course_id=${courseId}&level=${level}`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async getAdaptiveRecommendations() {
    const res = await fetch(`${API_BASE}/recommendations/adaptive`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  // Analytics
  async getStudentDashboard() {
    const res = await fetch(`${API_BASE}/analytics/student/dashboard`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async getStudentHistory() {
    const res = await fetch(`${API_BASE}/analytics/student/history`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async getTeacherTracking() {
    const res = await fetch(`${API_BASE}/analytics/teacher/tracking`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async getAdminOverview() {
    const res = await fetch(`${API_BASE}/analytics/admin/overview`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  // Admin
  async getAdminUsers(role = '') {
    const url = role ? `${API_BASE}/admin/users?role=${role}` : `${API_BASE}/admin/users`;
    const res = await fetch(url, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async createAdminUser(userData) {
    const res = await fetch(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(userData),
    });
    return handleResponse(res);
  },

  async updateAdminUser(userId, userData) {
    const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify(userData),
    });
    return handleResponse(res);
  },

  async deleteAdminUser(userId) {
    const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
      method: 'DELETE',
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async getAISettings() {
    const res = await fetch(`${API_BASE}/admin/ai-settings`, {
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },

  async updateAISettings(selectedModel, temperature = 0.3) {
    const res = await fetch(`${API_BASE}/admin/ai-settings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeader(),
      },
      body: JSON.stringify({ selected_model: selectedModel, temperature }),
    });
    return handleResponse(res);
  },

  async testAI(prompt) {
    const res = await fetch(`${API_BASE}/admin/ai-test?prompt=${encodeURIComponent(prompt || '')}`, {
      method: 'POST',
      headers: getAuthHeader(),
    });
    return handleResponse(res);
  },
};
