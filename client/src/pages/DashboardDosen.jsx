import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, 
  Sliders, 
  Inbox, 
  Users, 
  CheckCircle2, 
  Plus, 
  FolderPlus, 
  CalendarCheck, 
  ArrowRight,
  ChevronDown,
  BookOpen,
  X,
  UserPlus
} from 'lucide-react';
import { getSystemDateIndonesian } from '../utils/dateHelper';
import api from '../services/api';

const normalizeCourse = (c) => {
  if (!c || typeof c !== 'object') return null;
  const rawId = c._id || c.id || c.courseId;
  if (!rawId) return null;

  return {
    ...c,
    id: String(rawId),
    kodeMk: c.kodeMk || c.kode || 'MK',
    nama: c.nama || c.namaMk || 'Mata Kuliah',
    kelas: c.kelas || '-',
    kodeKelas: c.kodeKelas || '',
    semester: c.semester || 'Ganjil 2026/2027',
    pertemuanAktif: c.pertemuanAktif ?? c.pertemuan ?? 1,
    pertemuanTotal: c.pertemuanTotal ?? 16,
    enrolledStudents: Array.isArray(c.enrolledStudents)
      ? c.enrolledStudents
      : new Array(Number(c.mahasiswa) || 0).fill(null),
  };
};

const DashboardDosen = () => {
  const navigate = useNavigate();
  const [systemDate] = useState(() => getSystemDateIndonesian());

  const [dashboardData, setDashboardData] = useState(null);
  const [courseList, setCourseList] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState(
    () => localStorage.getItem('selectedCourseId') || ''
  );

  // Modal Buat Kelas/Course Baru
  const [isCreateCourseOpen, setIsCreateCourseOpen] = useState(false);
  const [newCourseForm, setNewCourseForm] = useState({
    kodeMk: '',
    nama: '',
    kelas: '',
    kodeKelas: '',
    semester: 'Ganjil 2026/2027',
  });
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Modal Undang Mahasiswa dari Dashboard
  const [inviteCourse, setInviteCourse] = useState(null);
  const [availableStudents, setAvailableStudents] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [inviteSearch, setInviteSearch] = useState('');
  const [isLoadingStudents, setIsLoadingStudents] = useState(false);
  const [isInviting, setIsInviting] = useState(false);

  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isLoading, setIsLoading] = useState(true);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const fetchDashboardAndCourses = useCallback(async (preferredId = '') => {
    setIsLoading(true);
    try {
      const [meRes, coursesRes, dashRes] = await Promise.all([
        api.get('/auth/me').catch(() => null),
        api.get('/courses').catch(() => null),
        api.get('/dashboard/dosen').catch(() => null),
      ]);

      const userFromApi =
        meRes?.data?.user || meRes?.user || null;
      if (userFromApi) {
        setCurrentUser(userFromApi);
        localStorage.setItem('user', JSON.stringify(userFromApi));
      }

      const dashPayload = dashRes?.data || null;
      setDashboardData(dashPayload);

      // 1. Ambil daftar kelas milik dosen yang login dari MongoDB (GET /api/courses)
      const rawCourses = Array.isArray(coursesRes?.data)
        ? coursesRes.data
        : Array.isArray(coursesRes?.data?.courses)
        ? coursesRes.data.courses
        : [];

      let normalizedList = Array.isArray(rawCourses)
        ? rawCourses.map(normalizeCourse).filter(Boolean)
        : [];

      // 2. Fallback dari /dashboard/dosen jika /courses kosong
      if (normalizedList.length === 0 && Array.isArray(dashPayload?.mataKuliah)) {
        normalizedList = dashPayload.mataKuliah
          .map((m) =>
            normalizeCourse({
              id: m.courseId || m._id || m.id,
              kodeMk: m.kodeMk || m.id,
              nama: m.nama,
              kelas: m.kelas,
              kodeKelas: m.kodeKelas || '',
              semester: m.semester || 'Ganjil 2026/2027',
              pertemuanAktif: m.pertemuan || 1,
              pertemuanTotal: m.pertemuanTotal || 16,
              mahasiswa: m.mahasiswa || 0,
            })
          )
          .filter(Boolean);
      }

      setCourseList(normalizedList);

      if (normalizedList.length > 0) {
        const storedId = preferredId || localStorage.getItem('selectedCourseId') || '';
        const found = normalizedList.find((c) => c.id === storedId) || normalizedList[0];
        setSelectedCourseId(found.id);
        localStorage.setItem('selectedCourseId', found.id);
      } else {
        setSelectedCourseId('');
        localStorage.removeItem('selectedCourseId');
      }
    } catch (err) {
      console.error('Gagal mengambil data dashboard:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardAndCourses();
  }, [fetchDashboardAndCourses]);

  const handleSelectCourse = (courseId) => {
    setSelectedCourseId(courseId);
    localStorage.setItem('selectedCourseId', courseId);
  };

  const handleCreateCourseSubmit = async (e) => {
    e.preventDefault();
    if (!newCourseForm.kodeMk || !newCourseForm.nama || !newCourseForm.kelas || !newCourseForm.kodeKelas) {
      showToast('Kode MK, nama mata kuliah, kelas, dan kode kelas wajib diisi.');
      return;
    }

    const payloadToSend = {
      kodeMk: newCourseForm.kodeMk.trim().toUpperCase(),
      nama: newCourseForm.nama.trim(),
      kelas: newCourseForm.kelas.trim(),
      kodeKelas: newCourseForm.kodeKelas.trim().toUpperCase(),
      semester: newCourseForm.semester,
    };

    setIsSavingCourse(true);
    try {
      const res = await api.post('/courses', payloadToSend);
      const rawCreated =
        res?.data?.course ||
        res?.data ||
        null;

      const created = normalizeCourse(rawCreated);

      setIsCreateCourseOpen(false);
      setNewCourseForm({
        kodeMk: '',
        nama: '',
        kelas: '',
        kodeKelas: '',
        semester: 'Ganjil 2026/2027',
      });
      showToast('Kelas & mata kuliah berhasil disimpan!');

      if (created) {
        setCourseList((prev) => {
          const exists = prev.some((item) => item.id === created.id);
          return exists ? prev : [created, ...prev];
        });
        setSelectedCourseId(created.id);
        localStorage.setItem('selectedCourseId', created.id);
      }

      await fetchDashboardAndCourses(created?.id || '');
    } catch (err) {
      console.error('Error POST /courses:', err);
      showToast(err?.message || 'Gagal menyimpan kelas baru.');
    } finally {
      setIsSavingCourse(false);
    }
  };

  const fetchStudentsForInvite = async (courseId, searchVal = '') => {
    setIsLoadingStudents(true);
    try {
      const res = await api.get(`/courses/${courseId}/students`, {
        params: searchVal ? { search: searchVal } : {},
      });
      setAvailableStudents(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.error('Gagal mengambil daftar mahasiswa:', err);
      setAvailableStudents([]);
    } finally {
      setIsLoadingStudents(false);
    }
  };

  const handleOpenInviteModal = async (courseObj) => {
    if (!courseObj?.id) return;
    setInviteCourse(courseObj);
    setSelectedStudentIds([]);
    setInviteSearch('');
    await fetchStudentsForInvite(courseObj.id, '');
  };

  const toggleInviteStudent = (sid) => {
    setSelectedStudentIds((prev) =>
      prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid]
    );
  };

  const handleInviteSubmit = async (e) => {
    e.preventDefault();
    if (!inviteCourse || selectedStudentIds.length === 0) return;
    setIsInviting(true);
    try {
      const res = await api.post(`/courses/${inviteCourse.id}/invite`, {
        studentIds: selectedStudentIds,
      });
      setInviteCourse(null);
      showToast(res?.message || 'Mahasiswa berhasil diundang ke kelas!');
      await fetchDashboardAndCourses(inviteCourse.id);
    } catch (err) {
      showToast(err?.message || 'Gagal mengundang mahasiswa.');
    } finally {
      setIsInviting(false);
    }
  };

  const activeCourse = useMemo(
    () =>
      courseList.find((c) => c.id === selectedCourseId) ||
      courseList[0] ||
      null,
    [courseList, selectedCourseId]
  );

  const displayName =
    currentUser?.namaLengkap ||
    currentUser?.name ||
    'Dosen';

  const allTugas = dashboardData?.tugasList || [];
  const filteredTugasList = useMemo(() => {
    if (!activeCourse) return allTugas;
    const matchByClass = allTugas.filter(
      (t) =>
        t.mk?.toLowerCase().includes(activeCourse.nama.toLowerCase()) &&
        t.mk?.toLowerCase().includes(activeCourse.kelas.toLowerCase())
    );
    return matchByClass.length > 0 ? matchByClass : allTugas;
  }, [allTugas, activeCourse]);

  const stats = [
    {
      title: 'Tugas semester ini',
      value: isLoading ? '-' : (dashboardData?.stats?.[0]?.value ?? '0'),
      subtext: dashboardData?.stats?.[0]?.subtext || '0 aktif · 0 penilaian',
      icon: FileText,
      path: '/tugas'
    },
    {
      title: 'Kuis terjadwal',
      value: isLoading ? '-' : (dashboardData?.stats?.[1]?.value ?? '0'),
      subtext: dashboardData?.stats?.[1]?.subtext || '0 aktif · 0 mendatang',
      icon: Sliders,
      path: '/kuis'
    },
    {
      title: 'Pengumpulan masuk',
      value: isLoading ? '-' : (dashboardData?.stats?.[2]?.value ?? '0'),
      subtext: dashboardData?.stats?.[2]?.subtext || '0 berkas menunggu penilaian',
      icon: Inbox,
      path: '/tugas'
    },
    {
      title: 'Mahasiswa di kelas aktif',
      value: isLoading
        ? '-'
        : String(activeCourse?.enrolledStudents?.length ?? 0),
      subtext: activeCourse
        ? `${activeCourse.kodeMk} · Kelas ${activeCourse.kelas}`
        : 'Pilih atau buat kelas',
      icon: Users,
      path: '/absensi'
    }
  ];

  const activeSession = dashboardData?.activeSession || null;
  const aktivitasList = (dashboardData?.aktivitasList || []).map((a) => ({
    ...a,
    icon: Inbox,
  }));

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white text-xs px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header & Pemilih Kelas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-gray-900 tracking-tight flex items-center gap-2">
            Selamat pagi, {displayName} 👋
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Berikut ringkasan perkuliahan Anda hari ini{systemDate ? `, ${systemDate}` : ''}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div className="relative">
            <BookOpen className="w-3.5 h-3.5 text-[#4F46E5] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <select
              value={selectedCourseId}
              onChange={(e) => handleSelectCourse(e.target.value)}
              className="appearance-none bg-white border border-gray-200/90 hover:border-indigo-300 text-gray-700 pl-9 pr-9 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer focus:outline-none focus:border-[#4F46E5]"
            >
              {courseList.length === 0 ? (
                <option value="">Belum ada kelas</option>
              ) : (
                courseList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.kodeMk} · {c.nama} ({c.kelas})
                  </option>
                ))
              )}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          <button
            type="button"
            onClick={() => setIsCreateCourseOpen(true)}
            className="inline-flex items-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Buat Kelas</span>
          </button>
        </div>
      </div>

      {/* 4 Kartu Metrik Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div 
              key={idx}
              onClick={() => navigate(stat.path)}
              className="bg-white p-5 rounded-2xl border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col justify-between hover:border-indigo-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500 group-hover:text-[#4F46E5] transition-colors">{stat.title}</span>
                <Icon className="w-4 h-4 text-[#4F46E5]" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-gray-900 leading-none group-hover:text-[#4F46E5] transition-colors">{stat.value}</p>
                <p className="text-[11px] text-gray-400 mt-2 truncate">{stat.subtext}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Banner Absensi Aktif */}
      {activeSession && (
        <div 
          onClick={() => navigate('/absensi')}
          className="bg-[#EAF8F1] border border-[#C6ECD6] rounded-2xl p-4 flex items-start sm:items-center gap-3 shadow-xs cursor-pointer hover:bg-[#dff5ea] transition-all"
        >
          <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5 sm:mt-0" />
          <div className="text-xs leading-relaxed flex-1">
            <span className="font-bold text-gray-900">
              Absensi {activeSession.mataKuliah} sedang dibuka hingga {activeSession.batasWaktu}.
            </span>
            <span className="text-gray-600 sm:ml-1 block sm:inline mt-0.5 sm:mt-0">
              Pertemuan {activeSession.pertemuan} · {activeSession.topik} · {activeSession.hadirCount} dari {activeSession.totalMahasiswa} mahasiswa sudah hadir. (Klik untuk kelola)
            </span>
          </div>
        </div>
      )}

      {/* Grid Konten 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Card 1: Perlu Perhatian Anda */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Perlu perhatian Anda</h2>
                <p className="text-xs text-gray-400 mt-0.5">Prioritas penilaian dan deadline terdekat.</p>
              </div>
              <button 
                type="button"
                onClick={() => navigate('/tugas')}
                className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] flex items-center gap-1 self-start sm:self-auto transition-colors cursor-pointer"
              >
                <span>Lihat semua tugas</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredTugasList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-xs text-gray-400">
                Belum ada tugas yang memerlukan perhatian saat ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[480px]">
                  <thead>
                    <tr className="border-b border-gray-100/90 text-gray-400 uppercase font-semibold text-[10px] tracking-wider">
                      <th className="pb-3 pr-4 font-semibold">TUGAS / MATA KULIAH</th>
                      <th className="pb-3 px-4 font-semibold">DEADLINE</th>
                      <th className="pb-3 pl-4 font-semibold text-right">PENGUMPULAN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50/80">
                    {filteredTugasList.map((tugas) => (
                      <tr 
                        key={tugas.id} 
                        onClick={() => navigate(tugas.path || '/tugas')}
                        className="hover:bg-gray-50/50 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 pr-4">
                          <p className="font-bold text-gray-900 text-xs hover:text-[#4F46E5] transition-colors">{tugas.judul}</p>
                          <p className="text-gray-400 text-[11px] mt-0.5">{tugas.mk}</p>
                        </td>
                        <td className="py-3.5 px-4 text-gray-600 font-normal whitespace-nowrap">
                          {tugas.deadline}
                        </td>
                        <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                          <span 
                            className={`inline-block px-3 py-1 rounded-md text-[11px] font-semibold text-center ${
                              tugas.badgeType === 'warning'
                                ? 'bg-[#FEF3C7] text-[#D97706]'
                                : 'bg-[#EEF2FF] text-[#4F46E5]'
                            }`}
                          >
                            {tugas.badgeText}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Card 2: Daftar Kelas / Course Yang Diampu */}
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Kelas &amp; mata kuliah yang diampu</h2>
                <p className="text-[11px] text-gray-400 mt-0.5">Klik kartu kelas untuk memilih kelas aktif.</p>
              </div>
              <span className="text-xs text-gray-400 font-normal">
                {courseList.length} kelas
              </span>
            </div>

            {isLoading ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-xs text-gray-400">
                Memuat daftar kelas dari database...
              </div>
            ) : courseList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-8 text-center text-xs text-gray-400 space-y-3">
                <p>Belum ada kelas yang tersimpan di database.</p>
                <button
                  type="button"
                  onClick={() => setIsCreateCourseOpen(true)}
                  className="inline-flex items-center gap-1.5 bg-[#EEF2FF] text-[#4F46E5] font-semibold px-3.5 py-2 rounded-xl hover:bg-indigo-100 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Buat kelas pertama</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {courseList.map((mk) => {
                  const isSelected = mk.id === selectedCourseId;
                  const jumlahMhs = mk.enrolledStudents?.length ?? 0;

                  return (
                    <div 
                      key={mk.id} 
                      onClick={() => handleSelectCourse(mk.id)}
                      className={`p-5 rounded-2xl border flex flex-col justify-between transition-all group cursor-pointer ${
                        isSelected
                          ? 'bg-[#EEF2FF]/60 border-[#4F46E5] shadow-xs'
                          : 'bg-[#f8f9fa] border-gray-100/90 hover:border-indigo-200 hover:shadow-xs'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-block px-2 py-0.5 text-[10px] font-bold bg-[#EEF2FF] text-[#4F46E5] rounded">
                            {mk.kodeMk}
                          </span>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-[#4F46E5] bg-white px-2 py-0.5 rounded-full border border-indigo-200">
                              Kelas Aktif
                            </span>
                          )}
                        </div>
                        <h3 className="text-sm font-bold text-gray-900 mt-2.5 group-hover:text-[#4F46E5] transition-colors">
                          {mk.nama}
                        </h3>
                        <p className="text-xs text-gray-400 mt-1">
                          Pertemuan {mk.pertemuanAktif ?? 1}/{mk.pertemuanTotal ?? 16} · {jumlahMhs} mahasiswa
                        </p>
                        {mk.kodeKelas && (
                          <p className="text-[10px] text-gray-400 mt-0.5 font-mono">
                            Kode Undangan Kelas: {mk.kodeKelas}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-4 pt-2 border-t border-gray-200/50 gap-2">
                        <span className="text-xs font-semibold text-[#4F46E5]">
                          Kelas {mk.kelas}
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenInviteModal(mk);
                            }}
                            className="text-[11px] font-semibold text-[#4F46E5] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <UserPlus className="w-3 h-3" />
                            <span>Undang</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              localStorage.setItem('selectedCourseId', mk.id);
                              navigate('/absensi');
                            }}
                            className="text-[11px] font-semibold text-gray-600 hover:text-[#4F46E5] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <span>Absensi</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Kolom Kanan */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-3.5">
            <h2 className="text-sm font-bold text-gray-900 mb-1">Akses cepat</h2>
            
            <div className="grid grid-cols-2 gap-3">
              <button 
                type="button"
                onClick={() => navigate('/tugas/buat')}
                className="flex items-center justify-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat tugas</span>
              </button>
              <button 
                type="button"
                onClick={() => navigate('/kuis')}
                className="flex items-center justify-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat kuis</span>
              </button>
            </div>

            <button 
              type="button"
              onClick={() => navigate('/materi')}
              className="w-full flex items-center justify-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-3 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Tambah materi</span>
            </button>

            <button 
              type="button"
              onClick={() => navigate('/absensi')}
              className="w-full flex items-center justify-center gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>Kelola absensi &amp; undang mhs</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Aktivitas terbaru</h2>
              <p className="text-[11px] text-gray-400 mt-0.5">Hari ini &amp; kemarin</p>
            </div>

            {aktivitasList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-gray-200 py-6 text-center text-xs text-gray-400">
                Belum ada aktivitas terbaru.
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                {aktivitasList.map((akt, idx) => {
                  const Icon = akt.icon;
                  return (
                    <div 
                      key={akt.id || idx} 
                      onClick={() => akt.path && navigate(akt.path)}
                      className="flex items-start gap-3 group cursor-pointer hover:bg-gray-50 p-1.5 rounded-xl transition-all"
                    >
                      <span className="p-1.5 bg-[#EEF2FF] text-[#4F46E5] rounded-lg mt-0.5 group-hover:bg-indigo-100 transition-colors shrink-0">
                        <Icon className="w-3.5 h-3.5"/>
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-gray-900 text-xs leading-snug group-hover:text-[#4F46E5] transition-colors">{akt.text}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{akt.time}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL BUAT KELAS / COURSE BARU */}
      {isCreateCourseOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCourseSubmit}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">
                Buat Kelas &amp; Mata Kuliah Baru
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateCourseOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Kode Mata Kuliah
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: IF203"
                  value={newCourseForm.kodeMk}
                  onChange={(e) =>
                    setNewCourseForm({ ...newCourseForm, kodeMk: e.target.value })
                  }
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Nama Mata Kuliah
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Basis Data"
                  value={newCourseForm.nama}
                  onChange={(e) =>
                    setNewCourseForm({ ...newCourseForm, nama: e.target.value })
                  }
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Nama Kelas
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: TI-3A"
                  value={newCourseForm.kelas}
                  onChange={(e) =>
                    setNewCourseForm({
                      ...newCourseForm,
                      kelas: e.target.value,
                    })
                  }
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Kode Kelas Unik (Untuk Mahasiswa Gabung Kelas)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: BD-TI3A-26"
                  value={newCourseForm.kodeKelas}
                  onChange={(e) =>
                    setNewCourseForm({
                      ...newCourseForm,
                      kodeKelas: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 uppercase font-mono focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setIsCreateCourseOpen(false)}
                className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSavingCourse}
                className="px-4 py-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSavingCourse ? 'Menyimpan...' : 'Simpan Kelas'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL UNDANG MAHASISWA KE KELAS */}
      {inviteCourse && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleInviteSubmit}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-gray-900">
                  Undang Mahasiswa ke Kelas
                </h3>
                <p className="text-[11px] text-gray-400">
                  {inviteCourse.kodeMk} · {inviteCourse.nama} ({inviteCourse.kelas})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteCourse(null)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-gray-700">
                  Pilih mahasiswa dari database
                </label>
                {selectedStudentIds.length > 0 && (
                  <span className="text-[11px] font-bold text-[#4F46E5]">
                    {selectedStudentIds.length} dipilih
                  </span>
                )}
              </div>

              <input
                type="text"
                value={inviteSearch}
                onChange={(e) => {
                  const val = e.target.value;
                  setInviteSearch(val);
                  fetchStudentsForInvite(inviteCourse.id, val);
                }}
                placeholder="Cari nama, NIM, email, atau kelas..."
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#4F46E5]"
              />

              <div className="max-h-64 overflow-y-auto border border-gray-100 rounded-xl divide-y divide-gray-100">
                {isLoadingStudents ? (
                  <p className="py-8 text-center text-[11px] text-gray-400">
                    Memuat daftar mahasiswa...
                  </p>
                ) : availableStudents.length === 0 ? (
                  <p className="py-8 text-center text-[11px] text-gray-400">
                    Tidak ada akun mahasiswa ditemukan di database.
                  </p>
                ) : (
                  availableStudents.map((mhs) => {
                    const checked = selectedStudentIds.includes(mhs.id);
                    return (
                      <label
                        key={mhs.id}
                        className={`flex items-center justify-between px-3.5 py-2.5 transition-colors ${
                          mhs.isEnrolled
                            ? 'bg-gray-50/70 opacity-60 cursor-not-allowed'
                            : checked
                            ? 'bg-[#EEF2FF]/70 cursor-pointer'
                            : 'hover:bg-gray-50 cursor-pointer'
                        }`}
                      >
                        <div>
                          <p className="font-bold text-gray-900">{mhs.namaLengkap}</p>
                          <p className="text-[11px] text-gray-400">
                            {mhs.nimOrNip} · Kelas {mhs.kelas || '-'} · {mhs.email}
                          </p>
                        </div>
                        {mhs.isEnrolled ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                            Sudah Terdaftar
                          </span>
                        ) : (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleInviteStudent(mhs.id)}
                            className="w-4 h-4 accent-[#4F46E5] rounded cursor-pointer"
                          />
                        )}
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setInviteCourse(null)}
                className="px-4 py-2 border border-gray-200 rounded-xl text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isInviting || selectedStudentIds.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isInviting ? 'Mengundang...' : 'Undang ke Kelas'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default DashboardDosen;