import api from './api';

export const authService = {
  // Login user
  login: async (credentials) => {
    const res = await api.post('/auth/login', credentials);
    if (res.data?.token) {
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
    }
    return res;
  },

  // Registrasi user
  register: async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.data?.token) {
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
    }
    return res;
  },

  // Mendapatkan data user yang sedang login
  getMe: async () => {
    return await api.get('/auth/me');
  },

  // Lupa kata sandi
  forgotPassword: async (email) => {
    return await api.post('/auth/forgot-password', { email });
  },

  // Reset kata sandi
  resetPassword: async (token, password) => {
    return await api.post('/auth/reset-password', { token, password });
  },

  // Ambil profil lengkap
  getProfile: async () => {
    return await api.get('/users/profile');
  },

  // Perbarui profil
  updateProfile: async (data) => {
    const res = await api.put('/users/profile', data);
    if (res.data) {
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      const updatedUser = { ...currentUser, ...res.data };
      localStorage.setItem('user', JSON.stringify(updatedUser));
    }
    return res;
  },

  // Ubah kata sandi
  changePassword: async (passwords) => {
    return await api.put('/users/change-password', passwords);
  },

  // Logout
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
};

export default authService;

