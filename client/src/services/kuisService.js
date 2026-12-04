import api from './api';

// Dosen
export const getQuizzes = (params) => api.get('/quizzes', { params });
// params: { courseId?, search?, sortBy?, order? }
export const createQuiz = (data) => api.post('/quizzes', data);
// data: { judul, courseId, waktuBuka, waktuTutup, durasiMenit, soal: [{tipe, tanya, opsi, kunci, panduan, bobot}] }
export const updateQuiz = (id, data) => api.put(`/quizzes/${id}`, data);
export const deleteQuiz = (id) => api.delete(`/quizzes/${id}`);
export const getQuizAttempts = (quizId) => api.get(`/quizzes/${quizId}/attempts`);
export const gradeEssay = (quizId, payload) =>
  api.patch(`/quizzes/${quizId}/grade`, payload);

// Mahasiswa
export const getStudentQuizzes = (params) => api.get('/quizzes/student', { params });
// params: { search?, sortBy?, order? }
export const getQuizById = (id) => api.get(`/quizzes/${id}`);
export const startQuiz = (id) => api.post(`/quizzes/${id}/start`);
export const logViolation = (id, tipe, reason = '') =>
  api.post(`/quizzes/${id}/violation`, { tipe, reason });
export const submitQuiz = (id, payload) => {
  const body = Array.isArray(payload) ? { jawaban: payload } : payload;
  return api.post(`/quizzes/${id}/submit`, body);
};
