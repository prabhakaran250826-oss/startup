const TOKEN_KEY = 's2e_token';
const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

async function request(path, options = {}) {
  const token = getToken();
  const isForm = options.body instanceof FormData;
  const headers = {
    ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!res.ok) {
    if (res.status >= 500 && !data.error) {
      throw new Error('Cannot reach the LEARN TO EARN backend server. Ensure the backend is running and database env vars are configured.');
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const authApi = {
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  demoLogin: (email) => request('/auth/demo-login', { method: 'POST', body: JSON.stringify({ email }) }),
  me: () => request('/auth/me'),
  updateProfile: (payload) => request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) }),
};

export const coursesApi = {
  list: () => request('/courses'),
  discover: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/courses/discover${qs ? `?${qs}` : ''}`);
  },
  enroll: (id) => request(`/courses/${id}/enroll`, { method: 'POST' }),
  completeLesson: (courseId, lessonId) => request(`/courses/${courseId}/lessons/${lessonId}/complete`, { method: 'POST' }),
  recommend: (payload) => request('/courses/recommend', { method: 'POST', body: JSON.stringify(payload) }),
};

export const practicalApi = {
  list: () => request('/practical'),
  submit: (id, formData) => request(`/practical/${id}/submit`, { method: 'POST', body: formData }),
};

export const assessmentsApi = {
  list: () => request('/assessments'),
  submit: (id, payload) => request(`/assessments/${id}/submit`, { method: 'POST', body: JSON.stringify(payload) }),
  submitProject: (id, formData) => request(`/assessments/${id}/submit-project`, { method: 'POST', body: formData }),
};

export const projectsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/projects${qs ? `?${qs}` : ''}`);
  },
  mine: () => request('/projects/mine'),
  create: (payload) => request('/projects', { method: 'POST', body: JSON.stringify(payload) }),
  apply: (id, payload) => request(`/projects/${id}/apply`, { method: 'POST', body: JSON.stringify(payload) }),
  applications: (id) => request(`/projects/${id}/applications`),
  decide: (id, appId, decision) => request(`/projects/${id}/applications/${appId}/decide`, { method: 'POST', body: JSON.stringify({ decision }) }),
  updateStatus: (id, status) => request(`/projects/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  submitWork: (id, formData) => request(`/projects/${id}/submit`, { method: 'POST', body: formData }),
  complete: (id, payload) => request(`/projects/${id}/complete`, { method: 'POST', body: JSON.stringify(payload) }),
  messages: (id) => request(`/projects/${id}/messages`),
  sendMessage: (id, message) => request(`/projects/${id}/messages`, { method: 'POST', body: JSON.stringify({ message }) }),
};

export const paymentsApi = {
  list: () => request('/payments'),
};

export const portfolioApi = {
  get: (studentId) => request(`/portfolio/${studentId}`),
};

export const internshipsApi = {
  list: () => request('/internships'),
  create: (payload) => request('/internships', { method: 'POST', body: JSON.stringify(payload) }),
  apply: (id, payload) => request(`/internships/${id}/apply`, { method: 'POST', body: JSON.stringify(payload) }),
  applicants: (id) => request(`/internships/${id}/applicants`),
  updateApplicant: (id, appId, payload) => request(`/internships/${id}/applicants/${appId}/status`, { method: 'POST', body: JSON.stringify(payload) }),
};

export const competitionsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
    return request(`/competitions${qs ? `?${qs}` : ''}`);
  },
  create: (payload) => request('/competitions', { method: 'POST', body: JSON.stringify(payload) }),
  apply: (id, payload) => request(`/competitions/${id}/apply`, { method: 'POST', body: JSON.stringify(payload) }),
  applications: (id) => request(`/competitions/${id}/applications`),
  updateApplication: (id, appId, payload) => request(`/competitions/${id}/applications/${appId}/status`, { method: 'POST', body: JSON.stringify(payload) }),
};

export const aiApi = {
  chat: (message) => request('/ai/chat', { method: 'POST', body: JSON.stringify({ message }) }),
};

export const notificationsApi = {
  list: () => request('/notifications'),
  readAll: () => request('/notifications/read-all', { method: 'POST' }),
};

export const adminApi = {
  overview: () => request('/admin/overview'),
  verifyStudent: (id, status, note) => request(`/admin/students/${id}/verify`, { method: 'POST', body: JSON.stringify({ status, note }) }),
  setUserStatus: (id, account_status) => request(`/admin/users/${id}/status`, { method: 'POST', body: JSON.stringify({ account_status }) }),
  createCourse: (payload) => request('/admin/courses', { method: 'POST', body: JSON.stringify(payload) }),
  reviewAssessment: (subId, payload) => request(`/admin/assessments/${subId}/review`, { method: 'POST', body: JSON.stringify(payload) }),
};
