import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 25000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('freelancer_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (localStorage.getItem('freelancer_token') && path !== '/login' && path !== '/register') {
        localStorage.removeItem('freelancer_token');
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  google: (data) => api.post('/auth/google', data),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  me: () => api.get('/auth/me'),
  changePassword: (data) => api.put('/auth/password', data),
};

export const categoryAPI = {
  list: () => api.get('/categories'),
  getBySlug: (slug) => api.get(`/categories/${slug}`),
};

export const projectAPI = {
  list: (params) => api.get('/projects', { params }),
  getById: (id) => api.get(`/projects/${id}`),
  create: (data) => api.post('/projects', data),
  uploadAttachment: (formData) =>
    api.post('/projects/upload-attachment', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id, data) => api.put(`/projects/${id}`, data),
  remove: (id) => api.delete(`/projects/${id}`),
  getMatches: (id) => api.get(`/projects/${id}/matches`),
  confirmContract: (id, data = {}) => api.post(`/projects/${id}/confirm-contract`, data),
  submitMilestone: (id, milestoneId, data) =>
    api.post(`/projects/${id}/milestones/${milestoneId}/submit`, data),
  reviewMilestone: (id, milestoneId, data) =>
    api.post(`/projects/${id}/milestones/${milestoneId}/review`, data),
  openDispute: (id, reason) => api.post(`/projects/${id}/dispute`, { reason }),
  invite: (id, data) => api.post(`/projects/${id}/invite`, data),
};

export const serviceAPI = {
  list: (params) => api.get('/services', { params }),
  mine: () => api.get('/services/mine'),
  getById: (id) => api.get(`/services/${id}`),
  create: (data) => api.post('/services', data),
  update: (id, data) => api.put(`/services/${id}`, data),
  remove: (id) => api.delete(`/services/${id}`),
};

export const proposalAPI = {
  submit: (data) => api.post('/proposals', data),
  getSent: (params) => api.get('/proposals/sent', { params }),
  getReceived: (params) => api.get('/proposals/received', { params }),
  update: (id, data) => api.put(`/proposals/${id}`, data),
  toggleShortlist: (id) => api.put(`/proposals/${id}/shortlist`),
  updateStatus: (id, status) => api.put(`/proposals/${id}/status`, { status }),
  withdraw: (id) => api.delete(`/proposals/${id}`),
};

export const userAPI = {
  listFreelancers: (params) => api.get('/users/freelancers', { params }),
  getProfile: (id) => api.get(`/users/${id}`),
  updateProfile: (data) => api.put('/users/profile', data),
  uploadResume: (formData) =>
    api.post('/users/upload-resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadAvatar: (formData) =>
    api.post('/users/upload-avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadDocument: (formData) =>
    api.post('/users/upload-document', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  toggleSavedProject: (projectId) => api.post(`/users/saved-projects/${projectId}`),
  getSavedProjects: () => api.get('/users/saved-projects'),
};

export const portfolioAPI = {
  listByFreelancer: (freelancerId) => api.get(`/portfolios/freelancer/${freelancerId}`),
  create: (data) => api.post('/portfolios', data),
  update: (id, data) => api.put(`/portfolios/${id}`, data),
  remove: (id) => api.delete(`/portfolios/${id}`),
};

export const reviewAPI = {
  highlights: () => api.get('/reviews/highlights'),
  create: (data) => api.post('/reviews', data),
  listByFreelancer: (freelancerId) => api.get(`/reviews/${freelancerId}`),
};

export const notificationAPI = {
  list: () => api.get('/notifications'),
  markRead: (id) => api.put(`/notifications/${id}/read`),
  markAllRead: () => api.put('/notifications/read-all'),
};

export const messageAPI = {
  listConversations: (params) => api.get('/messages/conversations', { params }),
  startConversation: (data) => api.post('/messages/conversations', data),
  getMessages: (conversationId) => api.get(`/messages/conversations/${conversationId}`),
  sendMessage: (conversationId, data) => api.post(`/messages/conversations/${conversationId}`, data),
};

export const paymentAPI = {
  summary: () => api.get('/payments/summary'),
  createIntent: (data) => api.post('/payments/intent', data),
  verifyRazorpay: (data) => api.post('/payments/razorpay/verify', data),
  releasePayout: (id) => api.post(`/payments/${id}/release`),
  requestRefund: (id, reason) => api.post(`/payments/${id}/refund-request`, { reason }),
};

export const adminAPI = {
  overview: () => api.get('/admin/overview'),
  users: (params) => api.get('/admin/users', { params }),
  updateUser: (id, data) => api.put(`/admin/users/${id}`, data),
  createCategory: (data) => api.post('/admin/categories', data),
  updateCategory: (id, data) => api.put(`/admin/categories/${id}`, data),
  deleteCategory: (id) => api.delete(`/admin/categories/${id}`),
  services: () => api.get('/admin/services'),
  moderateService: (id, status) => api.put(`/admin/services/${id}/moderate`, { status }),
  disputes: () => api.get('/admin/disputes'),
  resolveDispute: (id, data) => api.put(`/admin/disputes/${id}/resolve`, data),
  reports: () => api.get('/admin/reports'),
  createReport: (data) => api.post('/admin/reports', data),
  updateReport: (id, data) => api.put(`/admin/reports/${id}`, data),
};

export const assistantAPI = {
  chat: (data) => api.post('/assistant/chat', data),
  generateProject: (data) => api.post('/assistant/generate-project', data),
  improveProposal: (data) => api.post('/assistant/improve-proposal', data),
};

export default api;
