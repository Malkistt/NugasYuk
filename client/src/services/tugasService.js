import api from './api';

export const tugasService = {
  // Ambil daftar tugas dosen dengan statistik pengumpulan
  getAssignments: async (params = {}) => {
    return await api.get('/assignments', { params });
  },

  // Ambil daftar tugas mahasiswa dengan status pengerjaan
  getStudentAssignments: async (params = {}) => {
    return await api.get('/assignments/student', { params });
  },

  // Ambil detail tugas berdasarkan ID
  getAssignmentById: async (id) => {
    return await api.get(`/assignments/${id}`);
  },

  // Buat tugas baru (Khusus Dosen)
  createAssignment: async (formDataOrData) => {
    const isFormData = formDataOrData instanceof FormData;
    return await api.post('/assignments', formDataOrData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
  },

  // Perbarui tugas (Khusus Dosen)
  updateAssignment: async (id, formDataOrData) => {
    const isFormData = formDataOrData instanceof FormData;
    return await api.put(`/assignments/${id}`, formDataOrData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
  },

  // Hapus tugas (Khusus Dosen)
  deleteAssignment: async (id) => {
    return await api.delete(`/assignments/${id}`);
  },

  // Ambil daftar pengumpulan mahasiswa untuk dinilai dosen
  getSubmissions: async (assignmentId, params = {}) => {
    return await api.get(`/assignments/${assignmentId}/submissions`, { params });
  },

  // Kumpulkan tugas oleh mahasiswa (Mendukung file upload / link)
  submitAssignment: async (assignmentId, formDataOrData) => {
    const isFormData = formDataOrData instanceof FormData;
    return await api.post(`/assignments/${assignmentId}/submit`, formDataOrData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : {},
    });
  },

  // Beri nilai & masukan oleh dosen
  gradeSubmission: async (submissionId, gradeData) => {
    return await api.post(`/assignments/submissions/${submissionId}/grade`, gradeData);
  },
};

export default tugasService;

