import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { 
  Inbox, 
  Clock, 
  FileText, 
  BarChart2, 
  Search, 
  SlidersHorizontal, 
  ArrowUpDown, 
  Info,
  Check
} from 'lucide-react';
import { getSystemDateIndonesian } from '../utils/dateHelper';
import tugasService from '../services/tugasService';
import { resolveFileUrl } from '../services/api';

const stripUnsafeHtml = (html = '') => {
  if (!html) return '';
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<(iframe|object|embed|style)[\s\S]*?>[\s\S]*?<\/\1>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
};

const htmlToPlainText = (html = '') => {
  if (!html) return '';
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.textContent || div.innerText || '').trim();
};

const PenilaianTugasDosen = () => {
  const navigate = useNavigate();
  const [systemDate] = useState(() => getSystemDateIndonesian());

  const [activeTab, setActiveTab] = useState('semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOption, setSortOption] = useState('nama-az');
  
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  const { id } = useParams();
  const [assignment, setAssignment] = useState(null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);

  const [selectedStudent, setSelectedStudent] = useState(null);
  const [gradeInput, setGradeInput] = useState('');
  const [feedbackInput, setFeedbackInput] = useState('');
  const [isSaved, setIsSaved] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      let targetId = id;
      if (!targetId) {
        const aRes = await tugasService.getAssignments();
        if (aRes?.data && aRes.data.length > 0) {
          targetId = aRes.data[0].id;
        }
      }
      if (targetId) {
        const [assignRes, subRes] = await Promise.all([
          tugasService.getAssignmentById(targetId),
          tugasService.getSubmissions(targetId),
        ]);
        if (assignRes?.data) setAssignment(assignRes.data);
        if (subRes?.data) {
          setStudents(subRes.data);
          if (subRes.data.length > 0) {
            const currentMatch = selectedStudent
              ? subRes.data.find((s) => s.id === selectedStudent.id)
              : null;
            const targetStudent = currentMatch || subRes.data[0];
            setSelectedStudent(targetStudent);
            setGradeInput(targetStudent.nilai !== null ? String(targetStudent.nilai) : '');
            setFeedbackInput(targetStudent.feedback || '');
          }
        }
      }
    } catch (err) {
      console.error('Gagal memuat data penilaian:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [id]);

  const totalMhs = assignment?.totalMahasiswa ?? students.length ?? 0;
  const gradedStudents = students.filter((s) => s.nilai !== null && s.nilai !== undefined);
  const tepatCount = students.filter((s) => s.status === 'tepat' || s.statusCode === 'tepat').length;
  const terlambatCount = students.filter((s) => s.status === 'terlambat' || s.statusCode === 'terlambat').length;
  const belumCount = Math.max(0, totalMhs - students.length);
  const avgGrade =
    gradedStudents.length > 0
      ? Math.round(
          gradedStudents.reduce((acc, s) => acc + s.nilai, 0) /
            gradedStudents.length
        )
      : 0;

  const stats = [
    {
      title: 'Sudah mengumpulkan',
      value: `${students.length}/${totalMhs}`,
      subtext: totalMhs > 0 ? `${Math.round((students.length / totalMhs) * 100)}% mahasiswa` : '0% mahasiswa',
      icon: Inbox,
    },
    {
      title: 'Tepat waktu',
      value: String(tepatCount),
      subtext: `${terlambatCount} pengumpulan terlambat`,
      icon: Clock,
    },
    {
      title: 'Sudah dinilai',
      value: String(gradedStudents.length),
      subtext: `${students.length - gradedStudents.length} mahasiswa menunggu nilai`,
      icon: FileText,
    },
    {
      title: 'Rata-rata sementara',
      value: String(avgGrade),
      subtext: `Dari ${gradedStudents.length} nilai yang diterbitkan`,
      icon: BarChart2,
    },
  ];

  const handleSelectStudent = (student) => {
    setSelectedStudent(student);
    setGradeInput(student.nilai !== null ? String(student.nilai) : (student.inputNilai || ''));
    setFeedbackInput(student.feedback || '');
    setIsSaved(false);
  };

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    try {
      await tugasService.gradeSubmission(selectedStudent.id, {
        nilai: Number(gradeInput),
        feedback: feedbackInput,
      });
      setIsSaved(true);
      await fetchData();
      setTimeout(() => {
        setIsSaved(false);
      }, 2000);
    } catch (err) {
      alert(err?.message || 'Gagal menyimpan nilai');
    }
  };

  const handleToggleSortNama = () => {
    setSortOption(prev => prev === 'nama-az' ? 'nama-za' : 'nama-az');
    setCurrentPage(1);
  };

  const handleToggleSortNilai = () => {
    setSortOption(prev => {
      if (prev === 'nilai-tinggi') return 'nilai-rendah';
      if (prev === 'nilai-rendah') return 'nama-az';
      return 'nilai-tinggi';
    });
    setCurrentPage(1);
  };

  const filteredStudents = students.filter(s => {
    const matchTab = 
      activeTab === 'semua' ? true :
      activeTab === 'tepat' ? s.statusCode === 'tepat' :
      activeTab === 'terlambat' ? s.statusCode === 'terlambat' : true;
    
    const matchSearch = (s.nama || s.studentName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                        (s.nim || '').includes(searchQuery);
    return matchTab && matchSearch;
  }).sort((a, b) => {
    const namaA = a.nama || a.studentName || '';
    const namaB = b.nama || b.studentName || '';
    if (sortOption === 'nama-az') {
      return namaA.localeCompare(namaB);
    } else if (sortOption === 'nama-za') {
      return namaB.localeCompare(namaA);
    } else if (sortOption === 'nilai-tinggi') {
      return (b.nilai ?? -1) - (a.nilai ?? -1);
    } else if (sortOption === 'nilai-rendah') {
      return (a.nilai ?? 999) - (b.nilai ?? 999);
    }
    return 0;
  });

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / itemsPerPage));
  const paginatedStudents = filteredStudents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const selectedHasFile = Boolean(
    selectedStudent?.fileUrl ||
      selectedStudent?.link ||
      selectedStudent?.fileName ||
      selectedStudent?.file
  );
  const selectedTextRaw = selectedStudent?.catatan || selectedStudent?.teksJawaban || '';
  const selectedTextPlain = htmlToPlainText(selectedTextRaw);
  const selectedWordCount = selectedTextPlain
    ? selectedTextPlain.split(/\s+/).filter(Boolean).length
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <button 
              type="button" 
              onClick={() => navigate('/tugas')}
              className="text-xs font-semibold text-[#4F46E5] hover:underline cursor-pointer"
            >
              ← Kembali ke tugas
            </button>
          </div>
          <h1 className="text-2xl sm:text-[26px] font-bold text-gray-900 tracking-tight">
            {assignment?.judul || (loading ? 'Memuat tugas...' : 'Penilaian Tugas')}
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            {assignment
              ? `${assignment.mataKuliah || assignment.course?.nama || '-'} · ${assignment.kelas || assignment.course?.kelas || '-'} · Deadline ${assignment.deadlineText || '-'}`
              : 'Pilih tugas untuk memeriksa pengumpulan mahasiswa.'}
          </p>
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

      {/* Grid Layout 2 Kolom */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* Kolom Kiri: Pengumpulan Mahasiswa */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
            <h2 className="text-sm font-bold text-gray-900">Pengumpulan mahasiswa</h2>

            <div className="flex items-center gap-6 border-b border-gray-100 text-xs">
              <button 
                type="button" 
                onClick={() => handleTabChange('semua')}
                className={`pb-2.5 cursor-pointer font-medium transition-all ${
                  activeTab === 'semua'
                    ? 'border-b-2 border-[#4F46E5] text-[#4F46E5] font-semibold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Semua ({students.length})
              </button>
              <button 
                type="button" 
                onClick={() => handleTabChange('tepat')}
                className={`pb-2.5 cursor-pointer font-medium transition-all ${
                  activeTab === 'tepat'
                    ? 'border-b-2 border-[#4F46E5] text-[#4F46E5] font-semibold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Tepat ({tepatCount})
              </button>
              <button 
                type="button" 
                onClick={() => handleTabChange('terlambat')}
                className={`pb-2.5 cursor-pointer font-medium transition-all ${
                  activeTab === 'terlambat'
                    ? 'border-b-2 border-[#4F46E5] text-[#4F46E5] font-semibold'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Terlambat ({terlambatCount})
              </button>
              <button 
                type="button" 
                className="pb-2.5 text-gray-400 font-medium cursor-not-allowed"
              >
                Belum ({belumCount})
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input 
                  type="text"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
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
                    {sortOption === 'nilai-tinggi' ? 'Nilai Tertinggi' : sortOption === 'nilai-rendah' ? 'Nilai Terendah' : 'Semua nilai'}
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
              <table className="w-full text-left text-xs min-w-[480px]">
                <thead>
                  <tr className="border-b border-gray-100/90 text-gray-400 uppercase font-semibold text-[10px] tracking-wider">
                    <th className="pb-3 pr-4 font-semibold">MAHASISWA</th>
                    <th className="pb-3 px-4 font-semibold text-center">STATUS</th>
                    <th className="pb-3 pl-4 font-semibold text-right">NILAI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50/80">
                  {paginatedStudents.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="py-8 text-center text-gray-400">
                        Tidak ada data mahasiswa yang ditemukan.
                      </td>
                    </tr>
                  ) : (
                    paginatedStudents.map((s) => {
                      const isSelected = selectedStudent?.id === s.id;
                      return (
                        <tr 
                          key={s.id} 
                          onClick={() => handleSelectStudent(s)}
                          className={`cursor-pointer transition-colors ${
                            isSelected 
                              ? 'bg-[#EEF2FF]/60 hover:bg-[#EEF2FF]/80' 
                              : 'hover:bg-gray-50/50'
                          }`}
                        >
                          <td className="py-3.5 pr-4">
                            <p className={`font-bold text-xs ${isSelected ? 'text-[#4F46E5]' : 'text-gray-900'}`}>
                              {s.nama || s.studentName}
                            </p>
                            <p className="text-gray-400 text-[11px] mt-0.5">{s.nim}</p>
                          </td>

                          <td className="py-3.5 px-4 text-center whitespace-nowrap">
                            <span className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                              s.statusCode === 'terlambat'
                                ? 'bg-[#FEF3C7] text-[#D97706]'
                                : 'bg-[#EAF8F1] text-[#10B981]'
                            }`}>
                              {s.statusText || s.status}
                            </span>
                          </td>

                          <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                            <span className={`font-semibold text-xs ${s.nilai !== null && s.nilai !== undefined ? 'text-gray-900' : 'text-gray-400'}`}>
                              {s.nilai !== null && s.nilai !== undefined ? s.nilai : '—'}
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
                Menampilkan {filteredStudents.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-{Math.min(currentPage * itemsPerPage, filteredStudents.length)} dari {filteredStudents.length} mahasiswa
              </p>
              <div className="flex items-center gap-1.5">
                <button 
                  type="button" 
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Sebelumnya
                </button>
                
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <button 
                    key={p} 
                    type="button" 
                    onClick={() => setCurrentPage(p)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold cursor-pointer ${
                      currentPage === p ? 'bg-[#4F46E5] text-white' : 'border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {p}
                  </button>
                ))}

                <button 
                  type="button" 
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="px-2.5 py-1 border border-gray-200 rounded-lg text-gray-600 hover:bg-gray-50 text-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  Berikutnya
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Kolom Kanan: Detail Berkas, Teks Mahasiswa & Form Input Nilai */}
        <div className="lg:col-span-5 space-y-6">
          {!selectedStudent ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-8 text-center text-xs text-gray-400">
              {loading
                ? 'Memuat pengumpulan mahasiswa...'
                : 'Belum ada mahasiswa yang mengumpulkan tugas ini.'}
            </div>
          ) : (
            <>
              <div className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">{selectedStudent.nama || selectedStudent.studentName}</h2>
                  <p className="text-xs text-gray-400 mt-0.5">{selectedStudent.nim} · {selectedStudent.kelas}</p>
                </div>

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className={`inline-block px-2.5 py-1 rounded-md text-[11px] font-semibold ${
                    selectedStudent.statusCode === 'terlambat'
                      ? 'bg-[#FEF3C7] text-[#D97706]'
                      : 'bg-[#EAF8F1] text-[#10B981]'
                  }`}>
                    {selectedStudent.statusText || selectedStudent.status}
                  </span>
                  <span className="text-[11px] text-gray-400">{selectedStudent.submittedAtText || selectedStudent.submittedAt}</span>
                </div>

                {/* Berkas / Tautan Pengumpulan (Jika Ada) */}
                {selectedHasFile && (
                  <div className="p-3 bg-[#f8f9fa] border border-gray-100 rounded-xl flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="p-2 bg-[#EEF2FF] text-[#4F46E5] rounded-lg shrink-0">
                        <FileText className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-gray-800 truncate">{selectedStudent.fileName || selectedStudent.file}</p>
                        <p className="text-[10px] text-gray-400 mt-0.5">{selectedStudent.fileSize || 'Berkas'}</p>
                      </div>
                    </div>

                    {(selectedStudent.fileUrl || selectedStudent.link) && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#4F46E5] shrink-0">
                        <a
                          href={resolveFileUrl(selectedStudent.fileUrl || selectedStudent.link)}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:underline cursor-pointer"
                        >
                          Buka
                        </a>
                        <span className="text-gray-300">·</span>
                        <a
                          href={resolveFileUrl(selectedStudent.fileUrl || selectedStudent.link)}
                          target="_blank"
                          rel="noreferrer"
                          download
                          className="hover:underline cursor-pointer"
                        >
                          Unduh
                        </a>
                      </div>
                    )}
                  </div>
                )}

                {/* Teks / Deskripsi Pengumpulan Mahasiswa */}
                {selectedTextPlain ? (
                  <div className="bg-gray-50/90 p-3.5 rounded-xl border border-gray-100 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-gray-700">
                        Teks / deskripsi pengumpulan
                      </span>
                      <span className="text-[10px] text-gray-400">
                        {selectedWordCount} kata
                      </span>
                    </div>
                    <div
                      className="max-h-64 overflow-y-auto text-xs text-gray-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-[#4F46E5] [&_a]:underline [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
                      dangerouslySetInnerHTML={{
                        __html: stripUnsafeHtml(selectedTextRaw),
                      }}
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-400 italic">
                    Mahasiswa tidak menyertakan teks/deskripsi tambahan.
                  </p>
                )}
              </div>

              <form onSubmit={handleSaveGrade} className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">Nilai &amp; feedback</h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {selectedStudent.nilai !== null && selectedStudent.nilai !== undefined
                      ? `Nilai saat ini: ${selectedStudent.nilai}`
                      : 'Nilai belum diterbitkan untuk mahasiswa ini.'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">Nilai (0–100)</label>
                  <input 
                    type="number"
                    min="0"
                    max="100"
                    value={gradeInput}
                    onChange={(e) => setGradeInput(e.target.value)}
                    placeholder="90"
                    required
                    className="w-full bg-white border border-gray-200/90 rounded-xl px-4 py-2 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-gray-700">Feedback untuk mahasiswa</label>
                  <textarea 
                    rows={4}
                    value={feedbackInput}
                    onChange={(e) => setFeedbackInput(e.target.value)}
                    placeholder="Tuliskan catatan dan feedback untuk mahasiswa..."
                    className="w-full bg-white border border-gray-200/90 rounded-xl p-3 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#4F46E5] leading-relaxed resize-y"
                  />
                </div>

                <div className="bg-[#f8f9fa] border border-gray-100 rounded-xl p-3 flex items-center gap-2.5 text-xs text-gray-500">
                  <Info className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Feedback akan terlihat setelah nilai diterbitkan.</span>
                </div>

                <button 
                  type="submit"
                  className="w-full flex items-center justify-center gap-2 bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold py-2.5 px-4 rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  {isSaved ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Nilai berhasil diterbitkan!</span>
                    </>
                  ) : (
                    <span>Simpan &amp; terbitkan nilai</span>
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

export default PenilaianTugasDosen;