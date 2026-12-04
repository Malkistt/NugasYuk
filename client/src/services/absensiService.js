import api from './api';

// Dosen
export const getSessions = async (params) => {
  const res = await api.get('/attendance/sessions', { params });
  return res.data;
};

export const createSession = async (data) => {
  const res = await api.post('/attendance/sessions', data);
  return res.data;
};

export const closeSession = async (id) => {
  const res = await api.patch(`/attendance/sessions/${id}/close`);
  return res.data;
};

export const getSessionRecords = async (sessionId) => {
  const res = await api.get(`/attendance/sessions/${sessionId}/records`);
  return res.data;
};

export const verifyExcuse = async (recordId, action) => {
  const res = await api.patch(`/attendance/records/${recordId}/verify`, { action });
  return res.data;
};

export const updateRecordStatus = async (recordId, payload) => {
  const body = typeof payload === 'string' ? { status: payload } : payload;
  const res = await api.patch(`/attendance/records/${recordId}/status`, body);
  return res.data;
};

// Mahasiswa
export const getStudentCoursesAttendance = async () => {
  const res = await api.get('/attendance/student/courses');
  return res.data;
};

export const checkIn = async (sessionId, token) => {
  const res = await api.post('/attendance/check-in', { sessionId, token });
  return res.data;
};

export const submitExcuse = async (formData) => {
  const res = await api.post('/attendance/submit-excuse', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
};