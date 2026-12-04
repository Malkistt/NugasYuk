import api from './api';

export const materiService = {
  // Ambil daftar kelas yang diampu / diikuti
  getCourses: async () => {
    return await api.get('/courses');
  },

  // Buat kelas baru (Khusus Dosen)
  createCourse: async (data) => {
    return await api.post('/courses', data);
  },

  // Gabung ke kelas via kode kelas (Khusus Mahasiswa)
  joinCourse: async (kodeKelas) => {
    return await api.post('/courses/join', { kodeKelas });
  },

  // Ambil materi dengan filter, pencarian, dan pengurutan
  getMaterials: async (params = {}) => {
    return await api.get('/materials', { params });
  },

  // Ambil detail materi berdasarkan ID
  getMaterialById: async (id) => {
    return await api.get(`/materials/${id}`);
  },

  // Tambah materi baru (Mendukung upload file FormData atau link Google Drive)
  createMaterial: async (formDataOrData) => {
    const isFormData = formDataOrData instanceof FormData;
    return await api.post('/materials', formDataOrData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
  },

  // Perbarui materi
  updateMaterial: async (id, formDataOrData) => {
    const isFormData = formDataOrData instanceof FormData;
    return await api.put(`/materials/${id}`, formDataOrData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
  },

  // Hapus materi
  deleteMaterial: async (id) => {
    return await api.delete(`/materials/${id}`);
  },
};

export default materiService;

