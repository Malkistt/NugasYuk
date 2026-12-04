import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Download,
  Users,
  BarChart2,
  Trophy,
  CheckCircle2,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  Check,
  Info,
  CheckCircle,
  XCircle,
  ShieldAlert,
  ChevronDown,
} from 'lucide-react';
import {
  getQuizzes,
  getQuizById,
  getQuizAttempts,
  gradeEssay,
} from '../services/kuisService';

const OPSI_HURUF = ['A', 'B', 'C', 'D'];

const HasilKuisDosen = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [quizzes, setQuizzes] = useState([]);
  const [selectedQuizId, setSelectedQuizId] = useState(id || '');
  const [quiz, setQuiz] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('nama-az');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  const [selectedAttemptId, setSelectedAttemptId] = useState(null);
  const [esaiScores, setEsaiScores] = useState({});
  const [feedbackInput, setFeedbackInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);

  const loadQuizAndAttempts = useCallback(async (targetId) => {
    if (!targetId) {
      setQuiz(null);
      setAttempts([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [quizRes, attemptsRes] = await Promise.all([
        getQuizById(targetId),
        getQuizAttempts(targetId),
      ]);
      const quizObj = quizRes?.data || null;
      const attemptList = Array.isArray(attemptsRes?.data) ? attemptsRes.data : [];
      setQuiz(quizObj);
      setAttempts(attemptList);

      if (attemptList.length > 0) {
        setSelectedAttemptId((prev) =>
          prev && attemptList.some((a) => a.id === prev) ? prev : attemptList[0].id
        );
      } else {
        setSelectedAttemptId(null);
      }
    } catch (err) {
      console.error('Gagal memuat hasil kuis:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const listRes = await getQuizzes();
        const quizList = Array.isArray(listRes?.data) ? listRes.data : [];
        setQuizzes(quizList);
        const targetId = id || quizList[0]?.id || '';
        setSelectedQuizId(targetId);
        if (targetId) {
          await loadQuizAndAttempts(targetId);
        } else {
          setLoading(false);
        }
      } catch (err) {
        console.error('Gagal mengambil daftar kuis:', err);
        setLoading(false);
      }
    };
    init();
  }, [id, loadQuizAndAttempts]);

  const questions = useMemo(() => quiz?.questions || quiz?.soal || [], [quiz]);

  const pgQuestions = useMemo(
    () =>
      questions
        .map((q, idx) => ({ ...q, globalIndex: idx }))
        .filter((q) => q.tipe === 'pg'),
    [questions]
  );

  const esaiQuestions = useMemo(
    () =>
      questions
        .map((q, idx) => ({ ...q, globalIndex: idx }))
        .filter((q) => q.tipe === 'esai'),
    [questions]
  );

  const pgMax = useMemo(
    () => pgQuestions.reduce((acc, q) => acc + (Number(q.bobot) || 0), 0),
    [pgQuestions]
  );
  const esaiMax = useMemo(
    () => esaiQuestions.reduce((acc, q) => acc + (Number(q.bobot) || 0), 0),
    [esaiQuestions]
  );
  const totalMax = pgMax + esaiMax || 100;

  const selectedAttempt = useMemo(
    () => attempts.find((a) => a.id === selectedAttemptId) || attempts[0] || null,
    [attempts, selectedAttemptId]
  );

  useEffect(() => {
    if (!selectedAttempt) {
      setEsaiScores({});
      setFeedbackInput('');
      return;
    }
    const nextScores = {};
    esaiQuestions.forEach((eq) => {
      const ans = (selectedAttempt.answers || {})[eq.globalIndex];
      nextScores[eq.globalIndex] =
        ans?.nilaiEsai !== undefined && ans?.nilaiEsai !== null
          ? String(ans.nilaiEsai)
          : '';
    });
    setEsaiScores(nextScores);
    setFeedbackInput(selectedAttempt.feedback || '');
    setIsSaved(false);
  }, [selectedAttempt, esaiQuestions]);

  const mahasiswaList = useMemo(() => {
    return attempts.map((a) => ({
      id: a.id,
      nama: a.studentName || a.student?.namaLengkap || 'Mahasiswa',
      nim: a.nim || a.student?.nimOrNip || '-',
      pg: a.pgScore ?? 0,
      esai: a.esaiScore ?? 0,
      nilai: a.totalNilai ?? 0,
      status: a.status || 'Selesai',
      answers: a.answers || {},
      feedback: a.feedback || '',
      violationCount: a.violationCount || 0,
      violationLogs: a.violationLogs || [],
      submittedAt: a.submittedAt,
    }));
  }, [attempts]);

  const stats = useMemo(() => {
    const totalPeserta = quiz?.totalMahasiswa ?? mahasiswaList.length;
    const selesaiCount = mahasiswaList.filter((m) => m.submittedAt).length;
    const scores = mahasiswaList.map((m) => m.nilai);
    const avg =
      scores.length > 0
        ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
        : 0;
    const maxVal = scores.length > 0 ? Math.max(...scores) : 0;
    const minVal = scores.length > 0 ? Math.min(...scores) : 0;
    const kkmCount = scores.filter((n) => n >= 70).length;
    const kkmPct = scores.length > 0 ? Math.round((kkmCount / scores.length) * 100) : 0;

    return [
      {
        title: 'Peserta mengumpulkan',
        value: `${selesaiCount}/${totalPeserta}`,
        subtext: `${mahasiswaList.filter((m) => m.status === 'Menunggu').length} menunggu nilai esai`,
        icon: Users,
      },
      {
        title: 'Rata-rata nilai',
        value: String(avg),
        subtext: `Nilai maksimal ${totalMax}`,
        icon: BarChart2,
      },
      {
        title: 'Nilai tertinggi',
        value: String(maxVal),
        subtext: `Nilai terendah ${minVal}`,
        icon: Trophy,
      },
      {
        title: 'Mencapai KKM',
        value: String(kkmCount),
        subtext: `${kkmPct}% peserta · KKM 70`,
        icon: CheckCircle2,
      },
    ];
  }, [quiz, mahasiswaList, totalMax]);

  const handleSaveEsaiGrade = async (e) => {
    e.preventDefault();
    if (!quiz || !selectedAttempt) return;

    const grades = esaiQuestions.map((eq) => ({
      soalIndex: eq.globalIndex,
      nilai: Math.min(Number(eq.bobot) || 100, Math.max(0, Number(esaiScores[eq.globalIndex]) || 0)),
    }));

    setIsSaving(true);
    try {
      await gradeEssay(quiz.id, {
        attemptId: selectedAttempt.id,
        grades,
        feedback: feedbackInput,
      });
      setIsSaved(true);
      await loadQuizAndAttempts(quiz.id);
      setTimeout(() => setIsSaved(false), 2000);
    } catch (err) {
      alert(err?.message || 'Gagal menyimpan penilaian esai.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportCsv = () => {
    if (!quiz || mahasiswaList.length === 0) return;
    const rows = [
      ['Nama', 'NIM', 'Skor PG', 'Skor Esai', 'Total Nilai', 'Status', 'Pelanggaran'],
      ...mahasiswaList.map((m) => [
        `"${m.nama}"`,
        `"${m.nim}"`,
        m.pg,
        m.esai,
        m.nilai,
        m.status,
        m.violationCount,
      ]),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Hasil_${(quiz.judul || 'Kuis').replace(/\s+/g, '_')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleSortNama = () => {
    setSortOption((prev) => (prev === 'nama-az' ? 'nama-za' : 'nama-az'));
    setCurrentPage(1);
  };

  const handleToggleSortNilai = () => {
    setSortOption((prev) => {
      if (prev === 'nilai-tinggi') return 'nilai-rendah';
      if (prev === 'nilai-rendah') return 'nama-az';
      return 'nilai-tinggi';
    });
    setCurrentPage(1);
  };

  const filteredMahasiswa = mahasiswaList
    .filter(
      (m) =>
        m.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.nim.includes(searchQuery)
    )
    .sort((a, b) => {
      if (sortOption === 'nama-az') return a.nama.localeCompare(b.nama);
      if (sortOption === 'nama-za') return b.nama.localeCompare(a.nama);
      if (sortOption === 'nilai-tinggi') return b.nilai - a.nilai;
      if (sortOption === 'nilai-rendah') return a.nilai - b.nilai;
      return 0;
    });

  const totalPages = Math.max(1, Math.ceil(filteredMahasiswa.length / itemsPerPage));
  const paginatedMahasiswa = filteredMahasiswa.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const esaiTotalPreview = esaiQuestions.reduce(
    (acc, eq) => acc + (Number(esaiScores[eq.globalIndex]) || 0),
    0
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button
              type="button"
              onClick={() => navigate('/kuis')}
              className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
            >
              ← Kembali ke kelola kuis
            </button>
          </div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-gray-900 tracking-tight">
            {quiz ? `Hasil ${quiz.judul}` : 'Hasil Kuis'}
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            {quiz
              ? `${quiz.mataKuliah || '-'} · ${quiz.kelas || '-'} · ${pgQuestions.length} PG & ${esaiQuestions.length} Esai`
              : 'Belum ada kuis yang dipilih'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          {quizzes.length > 0 && (
            <div className="relative">
              <select
                value={selectedQuizId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSelectedQuizId(nextId);
                  navigate(`/kuis/hasil/${nextId}`);
                }}
                className="appearance-none bg-white border border-gray-200/90 text-gray-700 pl-3.5 pr-9 py-2.5 rounded-xl text-xs font-semibold shadow-xs cursor-pointer focus:outline-none focus:border-[#4F46E5]"
              >
                {quizzes.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.judul} ({q.kelas || q.mataKuliah})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          )}

          <button
            type="button"
            disabled={mahasiswaList.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-gray-50 border border-gray-200/90 text-gray-700 text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-4 h-4 text-gray-400" />
            <span>Ekspor hasil</span>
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
              className="bg-white p-5 rounded-2xl border border-gray-100 shadow-[0_1px_3px_rgba(0,0,0,0.03)] flex flex-col justify-between hover:border-indigo-100/80 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-gray-500">{stat.title}</span>
                <Icon className="w-4 h-4 text-[#4F46E5]" />
              </div>
              <div className="mt-3">
                <p className="text-3xl font-bold text-gray-900 leading-none">{stat.value}</p>
                <p className="text-[11px] text-gray-400 mt-2 truncate">{stat.subtext}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Grid Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Rekap Mahasiswa */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <div>
              <h2 className="text-sm font-bold text-gray-900">Rekap mahasiswa</h2>
              <p className="text-xs text-gray-400 mt-0.5">
                Klik baris mahasiswa untuk melihat jawaban PG, Esai, pelanggaran, dan penilaian.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Cari nama / NIM..."
                  className="w-full bg-white border border-gray-200/90 rounded-xl pl-10 pr-4 py-2 text-xs text-gray-700 placeholder-gray-400 focus:outline-none focus:border-[#4F46E5]"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleSortNilai}
                  className={`flex items-center gap-1.5 border px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    sortOption.includes('nilai')
                      ? 'bg-[#EEF2FF] border-indigo-200 text-[#4F46E5] font-semibold'
                      : 'bg-white border-gray-200/90 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-gray-400" />
                  <span>
                    {sortOption === 'nilai-tinggi'
                      ? 'Nilai Tertinggi'
                      : sortOption === 'nilai-rendah'
                      ? 'Nilai Terendah'
                      : 'Semua nilai'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleSortNama}
                  className={`flex items-center gap-1.5 border px-3 py-2 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                    sortOption.includes('nama')
                      ? 'bg-[#EEF2FF] border-indigo-200 text-[#4F46E5] font-semibold'
                      : 'bg-white border-gray-200/90 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
                  <span>{sortOption === 'nama-za' ? 'Nama Z-A' : 'Nama A-Z'}</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto pt-1">
              <table className="w-full text-left text-xs min-w-[500px]">
                <thead>
                  <tr className="border-b border-gray-100/90 text-gray-400 uppercase font-semibold text-[10px] tracking-wider">
                    <th className="pb-3 pr-4 font-semibold">MAHASISWA</th>
                    <th className="pb-3 px-3 font-semibold text-center">PG / {pgMax}</th>
                    <th className="pb-3 px-3 font-semibold text-center">ESAI / {esaiMax}</th>
                    <th className="pb-3 px-3 font-semibold text-center">NILAI</th>
                    <th className="pb-3 pl-3 font-semibold text-center">STATUS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50/80">
                  {loading ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-gray-400">
                        Memuat data peserta dari database...
                      </td>
                    </tr>
                  ) : paginatedMahasiswa.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-gray-400">
                        Belum ada mahasiswa yang mengerjakan kuis ini.
                      </td>
                    </tr>
                  ) : (
                    paginatedMahasiswa.map((m) => {
                      const isSelected = selectedAttempt?.id === m.id;
                      return (
                        <tr
                          key={m.id}
                          onClick={() => setSelectedAttemptId(m.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#EEF2FF]/60 hover:bg-[#EEF2FF]/80'
                              : 'hover:bg-gray-50/50'
                          }`}
                        >
                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-2">
                              <p className={`font-bold text-xs ${isSelected ? 'text-[#4F46E5]' : 'text-gray-900'}`}>
                                {m.nama}
                              </p>
                              {m.violationCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-bold">
                                  {m.violationCount}x
                                </span>
                              )}
                            </div>
                            <p className="text-gray-400 text-[11px] mt-0.5">{m.nim}</p>
                          </td>
                          <td className="py-3.5 px-3 text-center font-medium text-gray-700">{m.pg}</td>
                          <td className="py-3.5 px-3 text-center font-medium text-gray-700">{m.esai}</td>
                          <td className="py-3.5 px-3 text-center font-bold text-gray-900">{m.nilai}</td>
                          <td className="py-3.5 pl-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                                m.status === 'Menunggu'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-[#EAF8F1] text-[#10B981]'
                              }`}
                            >
                              {m.status}
                            </span>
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
                Menampilkan {filteredMahasiswa.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-
                {Math.min(currentPage * itemsPerPage, filteredMahasiswa.length)} dari {filteredMahasiswa.length} mahasiswa
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 text-xs disabled:opacity-40 cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Detail Jawaban PG, Esai, Pelanggaran */}
        <div className="lg:col-span-6 space-y-6">
          {!selectedAttempt ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-10 text-center text-xs text-gray-400">
              {loading
                ? 'Memuat detail jawaban mahasiswa...'
                : 'Pilih mahasiswa yang telah mengerjakan kuis untuk memeriksa jawaban dan memberi nilai esai.'}
            </div>
          ) : (
            <>
              {/* Log Pengawasan */}
              {selectedAttempt.violationCount > 0 && (
                <div className="bg-rose-50/60 border border-rose-200 rounded-2xl p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-rose-700 font-bold text-xs">
                      <ShieldAlert className="w-4 h-4" />
                      <span>Laporan Pengawasan ({selectedAttempt.violationCount} pelanggaran)</span>
                    </div>
                  </div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {(selectedAttempt.violationLogs || []).map((log, i) => (
                      <div key={i} className="flex items-center justify-between bg-white rounded-lg px-3 py-1.5 text-[11px] text-gray-700 border border-rose-100">
                        <span><strong>{log.category}:</strong> {log.reason}</span>
                        <span className="text-[10px] text-gray-400 font-mono shrink-0 ml-2">{log.waktu}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Review Jawaban Pilihan Ganda */}
              {pgQuestions.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      {selectedAttempt.studentName} — Jawaban Pilihan Ganda
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Skor PG: {selectedAttempt.pgScore ?? 0} / {pgMax}
                    </p>
                  </div>

                  <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {pgQuestions.map((q, idx) => {
                      const ans = (selectedAttempt.answers || {})[q.globalIndex] || {};
                      const pilihanIdx = ans.pilihanIndex;
                      const isCorrect = Boolean(ans.isCorrect);
                      const mhsText =
                        pilihanIdx !== null && pilihanIdx !== undefined && q.opsi?.[pilihanIdx] !== undefined
                          ? `${OPSI_HURUF[pilihanIdx]}. ${q.opsi[pilihanIdx]}`
                          : 'Tidak dijawab';
                      const kunciText =
                        q.kunci !== null && q.kunci !== undefined && q.opsi?.[q.kunci] !== undefined
                          ? `${OPSI_HURUF[q.kunci]}. ${q.opsi[q.kunci]}`
                          : '-';

                      return (
                        <div key={q.globalIndex} className="p-3 bg-gray-50 border border-gray-100 rounded-xl space-y-1.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-gray-800">
                              Soal {idx + 1}: {q.tanya}
                            </p>
                            {isCorrect ? (
                              <span className="flex items-center gap-1 text-emerald-600 font-semibold shrink-0 text-[11px]">
                                <CheckCircle className="w-3.5 h-3.5" /> Benar (+{q.bobot || 0})
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-rose-600 font-semibold shrink-0 text-[11px]">
                                <XCircle className="w-3.5 h-3.5" /> Salah (0)
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-gray-600 space-y-0.5 pt-1">
                            <p>
                              <span className="font-semibold">Jawaban Mahasiswa:</span>{' '}
                              <span className={isCorrect ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                                {mhsText}
                              </span>
                            </p>
                            {!isCorrect && (
                              <p>
                                <span className="font-semibold">Kunci Jawaban:</span>{' '}
                                <span className="text-emerald-700 font-bold">{kunciText}</span>
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Review & Penilaian Esai */}
              <form
                onSubmit={handleSaveEsaiGrade}
                className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4"
              >
                <div>
                  <h3 className="text-sm font-bold text-gray-900">
                    {esaiQuestions.length > 0 ? 'Jawaban & Penilaian Esai' : 'Feedback Kuis'}
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {esaiQuestions.length > 0
                      ? `Skor Esai (Maksimal ${esaiMax} poin)`
                      : 'Berikan catatan evaluasi untuk mahasiswa.'}
                  </p>
                </div>

                {esaiQuestions.map((eq, idx) => {
                  const ans = (selectedAttempt.answers || {})[eq.globalIndex] || {};
                  return (
                    <div key={eq.globalIndex} className="space-y-3 p-4 rounded-xl bg-[#f8f9fa] border border-gray-100">
                      <div className="space-y-1 text-xs">
                        <p className="font-bold text-gray-700">
                          Soal Esai {idx + 1} (Maks {eq.bobot || 0} poin):
                        </p>
                        <p className="text-gray-600 italic">&ldquo;{eq.tanya}&rdquo;</p>
                        {eq.panduan && (
                          <p className="text-[11px] text-indigo-600">Panduan: {eq.panduan}</p>
                        )}
                      </div>

                      <div className="space-y-1 text-xs">
                        <p className="font-bold text-gray-700">Jawaban Mahasiswa:</p>
                        <p className="text-gray-800 bg-white p-3 rounded-xl border border-gray-100 leading-relaxed">
                          {ans.jawabanEsai || '(Tidak ada jawaban)'}
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-gray-700">
                          Nilai Esai (0–{eq.bobot || 0})
                        </label>
                        <input
                          type="number"
                          min="0"
                          max={eq.bobot || 100}
                          value={esaiScores[eq.globalIndex] ?? ''}
                          onChange={(e) =>
                            setEsaiScores((prev) => ({
                              ...prev,
                              [eq.globalIndex]: e.target.value,
                            }))
                          }
                          required
                          className="w-full bg-white border border-gray-200/90 rounded-xl px-4 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5]"
                        />
                      </div>
                    </div>
                  );
                })}

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">Feedback untuk Mahasiswa</label>
                  <input
                    type="text"
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Catatan untuk mahasiswa..."
                    className="w-full bg-white border border-gray-200/90 rounded-xl px-4 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div className="bg-[#f8f9fa] border border-gray-100 rounded-xl p-3 flex items-center gap-2.5 text-xs text-gray-500">
                  <Info className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>
                    Nilai akhir menjadi: <strong>{(selectedAttempt.pgScore ?? 0) + esaiTotalPreview}</strong> / {totalMax}.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="w-full flex items-center justify-center gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSaved ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Nilai &amp; feedback disimpan!</span>
                    </>
                  ) : (
                    <span>{isSaving ? 'Menyimpan...' : 'Simpan & perbarui nilai akhir'}</span>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default HasilKuisDosen;
