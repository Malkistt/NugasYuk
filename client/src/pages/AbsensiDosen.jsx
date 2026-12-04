import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Download, 
  Clock, 
  CheckCircle2, 
  UserCheck, 
  UserPlus,
  Mail, 
  Search, 
  ArrowUpDown, 
  ChevronDown,
  Check,
  Copy,
  RefreshCw,
  KeyRound,
  FileText,
  AlertTriangle,
  X,
  ExternalLink,
  ShieldCheck,
  Ban
} from 'lucide-react';
import {
  getSessions,
  createSession,
  closeSession,
  getSessionRecords,
  verifyExcuse,
  updateRecordStatus,
} from '../services/absensiService';
import api, { resolveFileUrl } from '../services/api';

const isValidObjectId = (id) => /^[0-9a-fA-F]{24}$/.test(String(id || ''));

const AbsensiDosen = () => {
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState(
    () => localStorage.getItem('selectedCourseId') || ''
  );
  const [currentSession, setCurrentSession] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  // Modal Undang Mahasiswa
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [availableMahasiswa, setAvailableMahasiswa] = useState([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [inviteSearch, setInviteSearch] = useState('');
  const [isLoadingInviteList, setIsLoadingInviteList] = useState(false);
  const [isInviting, setIsInviting] = useState(false);

  // Form Sesi Absensi
  const [isSessionOpen, setIsSessionOpen] = useState(false);
  const [pertemuanSesi, setPertemuanSesi] = useState('1');
  const [topikSesi, setTopikSesi] = useState('');
  const [batasWaktu, setBatasWaktu] = useState('09:30');
  
  const [sessionToken, setSessionToken] = useState(() =>
    Math.floor(100000 + Math.random() * 900000).toString()
  );
  const [isCopied, setIsCopied] = useState(false);
  const [isGeneratingToken, setIsGeneratingToken] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('semua');
  const [sortOption, setSortOption] = useState('nama-az');
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;
  
  const [students, setStudents] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedStatus, setSelectedStatus] = useState('hadir');
  const [reasonInput, setReasonInput] = useState('');
  const [isStatusSaved, setIsStatusSaved] = useState(false);
  
  const [reviewModalStudent, setReviewModalStudent] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Muat sesi & daftar kehadiran mahasiswa pada kelas yang dipilih
  const loadCourseAttendanceData = useCallback(async (courseObj) => {
    if (!courseObj || !courseObj.id) {
      setStudents([]);
      setCurrentSession(null);
      setIsSessionOpen(false);
      return;
    }

    if (!isValidObjectId(courseObj.id)) {
      setStudents([]);
      setCurrentSession(null);
      setIsSessionOpen(false);
      return;
    }

    setIsLoading(true);
    try {
      const sessionsRes = await getSessions({ courseId: courseObj.id });
      const sessionsList = Array.isArray(sessionsRes?.data)
        ? sessionsRes.data
        : Array.isArray(sessionsRes)
        ? sessionsRes
        : [];
      const openSess = sessionsList.find((s) => s.isOpen) || sessionsList[0] || null;

      if (openSess) {
        setCurrentSession(openSess);
        setIsSessionOpen(Boolean(openSess.isOpen));
        setPertemuanSesi(String(openSess.pertemuan || 1));
        setTopikSesi(openSess.topik || '');
        if (openSess.tokenSesi) setSessionToken(openSess.tokenSesi);
        if (openSess.batasWaktu) {
          const cleanTime = openSess.batasWaktu.replace(' WIB', '').replace('.', ':').trim();
          if (/^\d{2}:\d{2}$/.test(cleanTime)) setBatasWaktu(cleanTime);
        }

        const recordsRes = await getSessionRecords(openSess.id);
        const recList = Array.isArray(recordsRes?.data)
          ? recordsRes.data
          : Array.isArray(recordsRes)
          ? recordsRes
          : [];
        setStudents(
          recList.map((r) => ({
            id: r.id,
            studentId: r.student,
            nama: r.nama || r.studentName,
            nim: r.nim || '-',
            waktu: r.waktuText || r.waktuFormatted || '—',
            status: r.statusText || 'Belum presensi',
            statusCode: r.statusCode || r.status || 'belum',
            rekap: r.rekap || '0/1',
            pengajuan: r.pengajuan && r.pengajuan.jenis ? r.pengajuan : null,
          }))
        );
      } else {
        setCurrentSession(null);
        setIsSessionOpen(false);
        const mhsRes = await api.get(`/courses/${courseObj.id}/students`).catch(() => null);
        const mhsList = Array.isArray(mhsRes?.data) ? mhsRes.data : [];
        const enrolledOnly = mhsList.filter((m) => m.isEnrolled);
        setStudents(
          enrolledOnly.map((m) => ({
            id: `unrecorded_${m.id}`,
            studentId: m.id,
            nama: m.namaLengkap,
            nim: m.nimOrNip || '-',
            waktu: '—',
            status: 'Belum presensi',
            statusCode: 'belum',
            rekap: '0/0',
            pengajuan: null,
          }))
        );
      }
    } catch (err) {
      console.error('Gagal memuat sesi absensi:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Muat semua kelas dosen dari MongoDB (/courses & fallback /dashboard/dosen)
  const fetchCoursesFromDb = useCallback(async () => {
    try {
      const [coursesRes, dashRes] = await Promise.all([
        api.get('/courses').catch(() => null),
        api.get('/dashboard/dosen').catch(() => null),
      ]);

      const rawCourses = Array.isArray(coursesRes?.data)
        ? coursesRes.data
        : Array.isArray(coursesRes?.data?.courses)
        ? coursesRes.data.courses
        : [];

      let list = Array.isArray(rawCourses)
        ? rawCourses
            .map((c) => ({
              ...c,
              id: String(c._id || c.id || ''),
            }))
            .filter((c) => Boolean(c.id))
        : [];

      if (list.length === 0 && Array.isArray(dashRes?.data?.mataKuliah)) {
        list = dashRes.data.mataKuliah
          .map((m) => ({
            id: String(m.courseId || m._id || m.id || ''),
            kodeMk: m.kodeMk || m.id,
            nama: m.nama,
            kelas: m.kelas,
            kodeKelas: m.kodeKelas || '',
          }))
          .filter((c) => Boolean(c.id));
      }

      setCourses(list);

      if (list.length > 0) {
        const savedId = localStorage.getItem('selectedCourseId');
        const matched = list.find((c) => c.id === savedId) || list[0];
        setSelectedCourseId(matched.id);
        localStorage.setItem('selectedCourseId', matched.id);
        await loadCourseAttendanceData(matched);
      } else {
        setSelectedCourseId('');
        localStorage.removeItem('selectedCourseId');
        setStudents([]);
      }
    } catch (err) {
      console.error('Gagal memuat daftar kelas:', err);
    }
  }, [loadCourseAttendanceData]);

  useEffect(() => {
    fetchCoursesFromDb();
  }, [fetchCoursesFromDb]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0] || null,
    [courses, selectedCourseId]
  );

  const handleCourseChange = async (newId) => {
    setSelectedCourseId(newId);
    localStorage.setItem('selectedCourseId', newId);
    setSelectedStudent(null);
    setCurrentPage(1);
    const chosen = courses.find((c) => c.id === newId);
    await loadCourseAttendanceData(chosen);
  };

  // Buka Modal Undang Mahasiswa
  const fetchAvailableStudentsForInvite = async (searchVal = '') => {
    if (!isValidObjectId(selectedCourseId)) return;
    setIsLoadingInviteList(true);
    try {
      const res = await api.get(`/courses/${selectedCourseId}/students`, {
        params: searchVal ? { search: searchVal } : {},
      });
      setAvailableMahasiswa(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      console.error('Gagal memuat daftar mahasiswa:', err);
      setAvailableMahasiswa([]);
    } finally {
      setIsLoadingInviteList(false);
    }
  };

  const handleOpenInviteModal = async () => {
    if (!isValidObjectId(selectedCourseId)) {
      showToast('Kelas ini belum tersimpan sebagai dokumen di MongoDB. Buat kelas via tombol Buat Kelas di Dashboard.');
      return;
    }
    setIsInviteModalOpen(true);
    setSelectedStudentIds([]);
    setInviteSearch('');
    await fetchAvailableStudentsForInvite('');
  };

  const toggleSelectMahasiswaInvite = (mhsId) => {
    setSelectedStudentIds((prev) =>
      prev.includes(mhsId) ? prev.filter((id) => id !== mhsId) : [...prev, mhsId]
    );
  };

  // Kirim undangan ke database
  const handleSubmitInvite = async (e) => {
    e.preventDefault();
    if (selectedStudentIds.length === 0) {
      showToast('Pilih minimal satu mahasiswa untuk diundang.');
      return;
    }

    setIsInviting(true);
    try {
      const res = await api.post(`/courses/${selectedCourseId}/invite`, {
        studentIds: selectedStudentIds,
      });

      const updatedCourse = res?.data?.course;
      if (updatedCourse) {
        setCourses((prev) =>
          prev.map((c) => (c.id === selectedCourseId ? updatedCourse : c))
        );
      }

      setIsInviteModalOpen(false);
      showToast(res?.message || 'Mahasiswa berhasil diundang ke kelas!');
      if (activeCourse) {
        await loadCourseAttendanceData(updatedCourse || activeCourse);
      }
    } catch (err) {
      showToast(err?.message || 'Gagal mengundang mahasiswa.');
    } finally {
      setIsInviting(false);
    }
  };

  // Buka / Tutup Sesi Absensi
  const handleToggleSession = async () => {
    if (!activeCourse) return;

    if (!isValidObjectId(activeCourse.id)) {
      showToast('Kelas ini belum memiliki ID database yang valid. Silakan buat kelas baru di Dashboard.');
      return;
    }

    try {
      if (isSessionOpen && currentSession?.id) {
        await closeSession(currentSession.id);
        setIsSessionOpen(false);
        showToast('Sesi presensi ditutup. Mahasiswa yang belum hadir tercatat Alpa.');
        await loadCourseAttendanceData(activeCourse);
      } else {
        const res = await createSession({
          courseId: activeCourse.id,
          pertemuan: Number(pertemuanSesi) || 1,
          topik: topikSesi.trim() || `Pertemuan ${pertemuanSesi}`,
          batasWaktu: `${batasWaktu} WIB`,
          tokenSesi: sessionToken,
        });
        const newSess = res?.data || res;
        if (newSess?.id) {
          setCurrentSession(newSess);
          setIsSessionOpen(true);
          if (newSess.tokenSesi) setSessionToken(newSess.tokenSesi);
        }
        showToast('Sesi presensi dibuka & notifikasi dikirim ke mahasiswa.');
        await loadCourseAttendanceData(activeCourse);
      }
    } catch (err) {
      showToast(err?.message || 'Gagal mengubah status sesi presensi.');
    }
  };

  const handleGenerateRandomToken = () => {
    setIsGeneratingToken(true);
    setTimeout(() => {
      const newToken = Math.floor(100000 + Math.random() * 900000).toString();
      setSessionToken(newToken);
      setIsGeneratingToken(false);
      showToast(`Kode token baru: ${newToken}`);
    }, 250);
  };

  const handleCopyToken = () => {
    navigator.clipboard?.writeText(sessionToken);
    setIsCopied(true);
    showToast(`Kode token ${sessionToken} berhasil disalin!`);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleVerifyExcuse = async (recordId, action) => {
    try {
      await verifyExcuse(recordId, action);
      showToast(
        action === 'approve'
          ? 'Pengajuan izin/sakit disetujui!'
          : 'Pengajuan ditolak. Status menjadi Alpa.'
      );
      setReviewModalStudent(null);
      if (activeCourse) await loadCourseAttendanceData(activeCourse);
    } catch (err) {
      showToast(err?.message || 'Gagal memproses pengajuan.');
    }
  };

  const handleSelectStudent = (st) => {
    setSelectedStudent(st);
    setSelectedStatus(
      ['hadir', 'izin', 'sakit', 'alpa'].includes(st.statusCode)
        ? st.statusCode
        : 'hadir'
    );
    setReasonInput('');
    setIsStatusSaved(false);
  };

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    if (!selectedStudent || !currentSession) {
      showToast('Buka sesi presensi terlebih dahulu untuk mengubah status kehadiran.');
      return;
    }

    try {
      await updateRecordStatus(selectedStudent.id, {
        status: selectedStatus,
        sessionId: currentSession.id,
        studentId: selectedStudent.studentId,
      });
      setIsStatusSaved(true);
      showToast(`Status ${selectedStudent.nama} diperbarui menjadi ${selectedStatus.toUpperCase()}.`);
      if (activeCourse) await loadCourseAttendanceData(activeCourse);
      setTimeout(() => setIsStatusSaved(false), 1500);
    } catch (err) {
      showToast(err?.message || 'Gagal memperbarui status kehadiran.');
    }
  };

  const handleToggleSortNama = () => {
    setSortOption((prev) => (prev === 'nama-az' ? 'nama-za' : 'nama-az'));
    setCurrentPage(1);
  };

  const hadirCount = students.filter((s) => s.statusCode === 'hadir').length;
  const izinCount = students.filter((s) => s.statusCode === 'izin').length;
  const sakitCount = students.filter((s) => s.statusCode === 'sakit').length;
  const menungguCount = students.filter((s) => s.statusCode === 'menunggu').length;
  const belumCount = students.filter((s) => s.statusCode === 'belum').length;

  const stats = [
    {
      title: 'Hadir',
      value: hadirCount.toString(),
      subtext:
        students.length > 0
          ? `${Math.round((hadirCount / students.length) * 100)}% dari ${students.length} mahasiswa`
          : '0% dari 0 mahasiswa',
      icon: UserCheck,
      color: 'text-[#10B981]',
    },
    {
      title: 'Menunggu Persetujuan',
      value: menungguCount.toString(),
      subtext: 'Izin/Sakit butuh verifikasi',
      icon: AlertTriangle,
      color: 'text-[#F59E0B]',
      badge: menungguCount > 0 ? `${menungguCount} Baru` : null,
    },
    {
      title: 'Izin & Sakit Disetujui',
      value: (izinCount + sakitCount).toString(),
      subtext: `${izinCount} Izin · ${sakitCount} Sakit`,
      icon: Mail,
      color: 'text-[#4F46E5]',
    },
    {
      title: 'Belum presensi',
      value: belumCount.toString(),
      subtext: isSessionOpen ? 'Sesi sedang berlangsung' : 'Menunggu sesi dibuka',
      icon: Clock,
      color: 'text-[#D97706]',
    },
  ];

  const filteredStudents = students
    .filter((s) => {
      const matchQuery =
        s.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.nim.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchQuery) return false;
      if (filterStatus === 'menunggu') return s.statusCode === 'menunggu';
      if (filterStatus === 'hadir') return s.statusCode === 'hadir';
      return true;
    })
    .sort((a, b) =>
      sortOption === 'nama-az'
        ? a.nama.localeCompare(b.nama)
        : b.nama.localeCompare(a.nama)
    );

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / itemsPerPage));
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const courseDisplayLabel = activeCourse
    ? `${activeCourse.kodeMk} · ${activeCourse.nama} — ${activeCourse.kelas}`
    : 'Belum ada kelas dipilih';

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white text-xs px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Bar + Tombol Undang Mahasiswa */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-gray-900 tracking-tight">
            Kelola absensi
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Buka sesi kehadiran, undang mahasiswa ke kelas, dan konfirmasi pengajuan izin/sakit.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={handleOpenInviteModal}
            className="inline-flex items-center justify-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Undang Mahasiswa</span>
          </button>

          <button 
            type="button"
            onClick={() => {
              if (students.length === 0) {
                showToast('Belum ada data mahasiswa untuk diekspor.');
                return;
              }
              const rows = [
                ['Nama', 'NIM', 'Waktu', 'Status', 'Rekap'],
                ...students.map((s) => [`"${s.nama}"`, `"${s.nim}"`, `"${s.waktu}"`, `"${s.status}"`, `"${s.rekap}"`]),
              ];
              const blob = new Blob([rows.map((r) => r.join(',')).join('\n')], { type: 'text/csv;charset=utf-8;' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `Rekap_Absensi_P${pertemuanSesi}.csv`;
              a.click();
              URL.revokeObjectURL(url);
              showToast('Rekap absensi (.csv) berhasil diunduh!');
            }}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-50 border border-gray-200/90 text-gray-700 text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-gray-400" />
            <span>Ekspor rekap</span>
          </button>
        </div>
      </div>

      {/* Card Top: Sesi Pertemuan */}
      <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">
              Sesi pertemuan {pertemuanSesi} {topikSesi ? `· ${topikSesi}` : ''}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">{courseDisplayLabel} ({students.length} mahasiswa)</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-full self-start sm:self-auto ${
            isSessionOpen ? 'text-[#10B981] bg-[#EAF8F1] border border-[#C6ECD6]' : 'text-gray-600 bg-gray-100'
          }`}>
            <span className={`w-2 h-2 rounded-full ${isSessionOpen ? 'bg-[#10B981] animate-pulse' : 'bg-gray-400'}`}></span>
            {isSessionOpen ? 'Sesi Presensi Terbuka' : 'Sesi Ditutup'}
          </span>
        </div>

        {/* KODE TOKEN MUNCUL KETIKA SESI DIBUKA */}
        {isSessionOpen ? (
          <div className="bg-gradient-to-r from-[#EEF2FF] to-[#F5F3FF] border border-[#C7D2FE] rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-white shadow-xs border border-indigo-100 flex items-center justify-center text-[#4F46E5] shrink-0">
                <KeyRound className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5] bg-white px-2 py-0.5 rounded-md border border-indigo-100">
                  Kode Token Sesi Kelas
                </span>
                <div className="flex items-baseline gap-3 mt-1.5">
                  <span className="text-2xl sm:text-3xl font-extrabold tracking-widest text-[#4F46E5] font-mono select-all">
                    {sessionToken}
                  </span>
                  <span className="text-xs text-gray-500">6 digit dinamis</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyToken}
                className="flex items-center gap-1.5 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-3.5 rounded-xl shadow-xs cursor-pointer"
              >
                {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{isCopied ? 'Tersalin' : 'Salin Kode'}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-5 text-center text-xs text-gray-500">
            Sesi presensi sedang ditutup. Isi topik pertemuan lalu klik <span className="font-semibold text-gray-800">"Buka sesi"</span> di bawah untuk mengaktifkan presensi.
          </div>
        )}

        {/* Form Kontrol Sesi */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 items-end pt-1">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">Kelas / Mata kuliah</label>
            <div className="relative">
              <select 
                value={selectedCourseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full appearance-none bg-white border border-gray-200/90 rounded-xl px-3.5 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5] cursor-pointer"
              >
                {courses.length === 0 ? (
                  <option value="">Belum ada kelas</option>
                ) : (
                  courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.kodeMk} · {c.nama} ({c.kelas})
                    </option>
                  ))
                )}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
          
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">Pertemuan</label>
            <div className="relative">
              <select 
                value={pertemuanSesi}
                onChange={(e) => setPertemuanSesi(e.target.value)}
                disabled={isSessionOpen}
                className="w-full appearance-none bg-white border border-gray-200/90 rounded-xl px-3.5 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5] cursor-pointer disabled:bg-gray-50"
              >
                {Array.from({ length: 16 }, (_, i) => i + 1).map((num) => (
                  <option key={num} value={String(num)}>
                    Pertemuan {num}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">Topik Materi</label>
            <input
              type="text"
              value={topikSesi}
              onChange={(e) => setTopikSesi(e.target.value)}
              disabled={isSessionOpen}
              placeholder="Contoh: Normalisasi"
              className="w-full bg-white border border-gray-200/90 rounded-xl px-3.5 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5] disabled:bg-gray-50"
            />
          </div>
          
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">Batas waktu (Jam)</label>
            <div className="relative">
              <input 
                type="time" 
                value={batasWaktu}
                onChange={(e) => setBatasWaktu(e.target.value)}
                disabled={isSessionOpen}
                className="w-full bg-white border border-gray-200/90 rounded-xl pl-3.5 pr-9 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5] disabled:bg-gray-50"
              />
              <Clock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {!isSessionOpen && (
              <button
                type="button"
                onClick={handleGenerateRandomToken}
                disabled={isGeneratingToken}
                title="Acak Token"
                className="p-2.5 border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isGeneratingToken ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button 
              type="button" 
              disabled={!selectedCourseId}
              onClick={handleToggleSession}
              className={`w-full flex items-center justify-center text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isSessionOpen ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#10B981] hover:bg-[#059669]'
              }`}
            >
              {isSessionOpen ? 'Tutup sesi' : 'Buka sesi'}
            </button>
          </div>
        </div>
      </div>

      {/* 4 Kartu Metrik Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div 
              key={idx}
              className="bg-white p-5 rounded-2xl border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">{stat.title}</span>
                <div className="flex items-center gap-1.5">
                  {stat.badge && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">
                      {stat.badge}
                    </span>
                  )}
                  <Icon className={`w-4 h-4 ${stat.color}`} />
                </div>
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-gray-900 leading-none">{stat.value}</p>
                <p className="text-[11px] text-gray-400 mt-2 truncate">{stat.subtext}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid Layout 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Kehadiran mahasiswa</h2>
                <p className="text-xs text-gray-400 mt-0.5">Pertemuan {pertemuanSesi}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setFilterStatus('semua'); setCurrentPage(1); }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    filterStatus === 'semua' ? 'bg-[#4F46E5] text-white' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  Semua ({students.length})
                </button>
                <button
                  type="button"
                  onClick={() => { setFilterStatus('menunggu'); setCurrentPage(1); }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    filterStatus === 'menunggu' ? 'bg-amber-600 text-white' : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  Menunggu ({menungguCount})
                </button>
                <button
                  type="button"
                  onClick={() => { setFilterStatus('hadir'); setCurrentPage(1); }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                    filterStatus === 'hadir' ? 'bg-[#10B981] text-white' : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  Hadir ({hadirCount})
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  placeholder="Cari nama / NIM..."
                  className="w-full bg-white border border-gray-200/90 rounded-xl pl-10 pr-4 py-2 text-xs text-gray-700 focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <button 
                type="button" 
                onClick={handleToggleSortNama}
                className="flex items-center gap-1.5 bg-white border border-gray-200/90 px-3.5 py-2 rounded-xl text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                <span>{sortOption === 'nama-za' ? 'Nama Z-A' : 'Nama A-Z'}</span>
              </button>
            </div>

            <div className="overflow-x-auto pt-1">
              <table className="w-full text-left text-xs min-w-[540px]">
                <thead>
                  <tr className="border-b border-gray-100/90 text-gray-400 uppercase font-semibold text-[10px] tracking-wider">
                    <th className="pb-3 pr-4 font-semibold">MAHASISWA</th>
                    <th className="pb-3 px-4 font-semibold text-center">WAKTU</th>
                    <th className="pb-3 px-4 font-semibold text-center">STATUS</th>
                    <th className="pb-3 px-4 font-semibold text-center">BUKTI</th>
                    <th className="pb-3 pl-4 font-semibold text-right">REKAP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50/80">
                  {paginatedStudents.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-10 text-center text-gray-400 text-xs space-y-2">
                        <p>{isLoading ? 'Memuat data mahasiswa...' : 'Belum ada mahasiswa di kelas ini.'}</p>
                        {!isLoading && selectedCourseId && (
                          <button
                            type="button"
                            onClick={handleOpenInviteModal}
                            className="inline-flex items-center gap-1.5 text-[#4F46E5] font-semibold hover:underline cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Undang mahasiswa sekarang</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedStudents.map((s) => {
                      const isSelected = selectedStudent?.id === s.id;
                      const hasPending = s.statusCode === 'menunggu';
                      return (
                        <tr 
                          key={s.id} 
                          onClick={() => handleSelectStudent(s)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-[#EEF2FF]/60' : 'hover:bg-gray-50/50'
                          }`}
                        >
                          <td className="py-3.5 pr-4">
                            <p className={`font-bold text-xs ${isSelected ? 'text-[#4F46E5]' : 'text-gray-900'}`}>
                              {s.nama}
                            </p>
                            <p className="text-gray-400 text-[11px] mt-0.5">{s.nim}</p>
                          </td>
                          <td className="py-3.5 px-4 text-center text-gray-600">{s.waktu}</td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                              s.statusCode === 'hadir' ? 'bg-[#EAF8F1] text-[#10B981]' :
                              s.statusCode === 'izin' ? 'bg-[#FEF3C7] text-[#D97706]' :
                              s.statusCode === 'sakit' ? 'bg-[#FEE2E2] text-[#DC2626]' :
                              s.statusCode === 'alpa' ? 'bg-red-100 text-red-700' :
                              hasPending ? 'bg-[#FEF3C7] text-[#B45309]' :
                              'bg-gray-100 text-gray-600'
                            }`}>
                              {s.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            {s.pengajuan ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setReviewModalStudent(s);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-amber-500 text-white cursor-pointer"
                              >
                                <FileText className="w-3 h-3" />
                                <span>Periksa</span>
                              </button>
                            ) : (
                              <span className="text-gray-300 text-[11px]">—</span>
                            )}
                          </td>
                          <td className="py-3.5 pl-4 text-right font-semibold text-xs text-[#4F46E5]">
                            {s.rekap}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-400 pt-3 border-t border-gray-50">
              <p className="text-[11px]">
                Menampilkan {filteredStudents.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-{Math.min(currentPage * itemsPerPage, filteredStudents.length)} dari {filteredStudents.length} mahasiswa
              </p>
              <div className="flex items-center gap-1.5">
                <button 
                  type="button" 
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-gray-600 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button 
                  type="button" 
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-gray-600 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Ubah Status Manual */}
        <div className="lg:col-span-4 space-y-6">
          <form onSubmit={handleSaveStatus} className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <div>
              <h3 className="text-sm font-bold text-gray-900">Ubah status manual</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                {selectedStudent ? `${selectedStudent.nama} · ${selectedStudent.nim}` : 'Pilih mahasiswa dari tabel'}
              </p>
            </div>
            
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-700">Status kehadiran</label>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full bg-white border border-gray-200/90 rounded-xl px-4 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5] cursor-pointer"
              >
                <option value="hadir">Hadir</option>
                <option value="izin">Izin</option>
                <option value="sakit">Sakit</option>
                <option value="alpa">Alpa</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-gray-700">Catatan perubahan</label>
              <input 
                type="text"
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Tambahkan alasan..."
                className="w-full bg-white border border-gray-200/90 rounded-xl px-4 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <button 
              type="submit"
              disabled={!selectedStudent || !currentSession}
              className="w-full flex items-center justify-center gap-2 bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-50 text-white text-xs font-semibold py-2.5 px-4 rounded-xl cursor-pointer"
            >
              {isStatusSaved ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Status tersimpan!</span>
                </>
              ) : (
                <span>Simpan status</span>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* MODAL UNDANG MAHASISWA KE KELAS */}
      {isInviteModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitInvite}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 text-[#4F46E5] flex items-center justify-center">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    Undang Mahasiswa ke Kelas
                  </h3>
                  <p className="text-[11px] text-gray-400">{courseDisplayLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsInviteModalOpen(false)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-gray-700">
                  Pilih akun mahasiswa terdaftar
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
                  fetchAvailableStudentsForInvite(val);
                }}
                placeholder="Cari nama lengkap, NIM, email, atau kelas mahasiswa..."
                className="w-full border border-gray-200 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-[#4F46E5]"
              />

              <div className="max-h-64 overflow-y-auto border border-gray-100 rounded-xl divide-y divide-gray-100">
                {isLoadingInviteList ? (
                  <p className="py-8 text-center text-[11px] text-gray-400">
                    Memuat daftar mahasiswa...
                  </p>
                ) : availableMahasiswa.length === 0 ? (
                  <p className="py-8 text-center text-[11px] text-gray-400">
                    Tidak ada akun mahasiswa ditemukan.
                  </p>
                ) : (
                  availableMahasiswa.map((mhs) => {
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
                          <p className="font-bold text-gray-900">
                            {mhs.namaLengkap}
                          </p>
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
                            onChange={() => toggleSelectMahasiswaInvite(mhs.id)}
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
                onClick={() => setIsInviteModalOpen(false)}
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

      {/* MODAL VERIFIKASI PENGAJUAN IZIN / SAKIT */}
      {reviewModalStudent && reviewModalStudent.pengajuan && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-gray-900">
                Verifikasi Pengajuan {reviewModalStudent.pengajuan.jenis} — {reviewModalStudent.nama}
              </h3>
              <button
                type="button"
                onClick={() => setReviewModalStudent(null)}
                className="p-1 rounded-lg text-gray-400 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-gray-700 bg-amber-50/70 border border-amber-100 rounded-xl p-3 italic">
              "{reviewModalStudent.pengajuan.alasan}"
            </p>

            {reviewModalStudent.pengajuan.buktiUrl && (
              <a
                href={resolveFileUrl(reviewModalStudent.pengajuan.buktiUrl)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4F46E5] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Bukti Lampiran ({reviewModalStudent.pengajuan.buktiNama || 'Berkas'})</span>
              </a>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
              <button
                type="button"
                onClick={() => handleVerifyExcuse(reviewModalStudent.id, 'reject')}
                className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>Tolak</span>
              </button>
              <button
                type="button"
                onClick={() => handleVerifyExcuse(reviewModalStudent.id, 'approve')}
                className="px-4 py-2 bg-[#10B981] hover:bg-[#059669] text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Setujui {reviewModalStudent.pengajuan.jenis}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AbsensiDosen;