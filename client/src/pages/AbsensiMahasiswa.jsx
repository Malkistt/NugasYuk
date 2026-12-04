import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarCheck,
  BookOpen,
  TrendingUp,
  Clock,
  ArrowRight,
  Search,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
} from "lucide-react";
import { getStudentCoursesAttendance } from "../services/absensiService";
import materiService from "../services/materiService";
import { useAuth } from "../context/AuthContext";

export default function AbsensiMahasiswa() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [coursesData, setCoursesData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("semua");
  const [activeSessionIndex, setActiveSessionIndex] = useState(0);

  const [showJoinModal, setShowJoinModal] = useState(false);
  const [kodeKelasInput, setKodeKelasInput] = useState("");
  const [joinError, setJoinError] = useState("");
  const [isJoining, setIsJoining] = useState(false);

  const fetchCoursesAttendance = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getStudentCoursesAttendance();
      setCoursesData(Array.isArray(res) ? res : res?.data || []);
    } catch (err) {
      setError(err?.message || "Gagal memuat absensi");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCoursesAttendance();
  }, []);

  const handleJoinCourse = async (e) => {
    e.preventDefault();
    if (!kodeKelasInput.trim()) {
      setJoinError("Masukkan kode kelas dari dosen.");
      return;
    }
    setIsJoining(true);
    setJoinError("");
    try {
      await materiService.joinCourse(kodeKelasInput.trim().toUpperCase());
      setShowJoinModal(false);
      setKodeKelasInput("");
      await fetchCoursesAttendance();
    } catch (err) {
      setJoinError(err?.message || "Kode kelas tidak ditemukan.");
    } finally {
      setIsJoining(false);
    }
  };

  // Hitung statistik setiap mata kuliah
  const enrichedCourses = useMemo(() => {
    return coursesData.map((course) => {
      const riwayat = course.riwayat || [];
      const totalSelesai = riwayat.length;
      const hadirCount = riwayat.filter(
        (r) => r.status?.toLowerCase() === "hadir" || r.statusCode === "hadir"
      ).length;
      const izinCount = riwayat.filter(
        (r) => r.status?.toLowerCase() === "izin" || r.statusCode === "izin"
      ).length;
      const sakitCount = riwayat.filter(
        (r) => r.status?.toLowerCase() === "sakit" || r.statusCode === "sakit"
      ).length;
      const alpaCount = riwayat.filter(
        (r) => r.status?.toLowerCase() === "alpa" || r.statusCode === "alpa"
      ).length;
      const persentase =
        course.persentase !== undefined
          ? course.persentase
          : totalSelesai > 0
          ? Math.round((hadirCount / totalSelesai) * 100)
          : 100;

      return {
        ...course,
        stats: {
          totalSelesai,
          hadirCount,
          izinCount,
          sakitCount,
          alpaCount,
          persentase,
        },
      };
    });
  }, [coursesData]);

  // Daftar seluruh mata kuliah yang memiliki sesi terbuka hari ini (untuk karousel)
  const activeSessionCourses = useMemo(() => {
    return enrichedCourses.filter(
      (c) => c.sesiAktif && c.sesiAktif.status === "Belum presensi"
    );
  }, [enrichedCourses]);

  const totalOpenSessions = activeSessionCourses.length;
  const currentSessionCourse =
    activeSessionCourses[activeSessionIndex] || activeSessionCourses[0];

  // Statistik global semester
  const globalStats = useMemo(() => {
    const totalCourses = enrichedCourses.length;
    const avgAttendance = Math.round(
      enrichedCourses.reduce((acc, c) => acc + c.stats.persentase, 0) /
        (totalCourses || 1)
    );

    return {
      totalCourses,
      avgAttendance,
      activeSessionsCount: totalOpenSessions,
    };
  }, [enrichedCourses, totalOpenSessions]);

  // Filter daftar mata kuliah
  const filteredCourses = useMemo(() => {
    return enrichedCourses.filter((course) => {
      const matchSearch =
        course.mataKuliah.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.kodeMk.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.dosen.toLowerCase().includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;
      if (statusFilter === "sesi_terbuka") {
        return Boolean(course.sesiAktif);
      }
      return true;
    });
  }, [enrichedCourses, searchQuery, statusFilter]);

  const handlePrevSession = () => {
    setActiveSessionIndex((prev) =>
      prev === 0 ? totalOpenSessions - 1 : prev - 1
    );
  };

  const handleNextSession = () => {
    setActiveSessionIndex((prev) =>
      prev === totalOpenSessions - 1 ? 0 : prev + 1
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Judul */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-slate-800 sm:text-[26px]">
            Kehadiran perkuliahan
          </h1>
          <p className="mt-1 text-[12px] text-slate-500 sm:text-[13px]">
            Pilih mata kuliah untuk melakukan presensi atau melihat riwayat
            kehadiran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowJoinModal(true);
            setJoinError("");
          }}
          className="inline-flex h-10 items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 sm:self-auto"
        >
          <Plus size={15} />
          <span>Gabung kelas</span>
        </button>
      </div>

      {/* Banner Sesi Presensi Terbuka (Otomatis jadi Karousel jika > 1 mata kuliah) */}
      {currentSessionCourse && (
        <div className="rounded-2xl border border-indigo-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <CalendarCheck size={22} strokeWidth={1.9} />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                    Sesi terbuka
                  </span>
                  <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700">
                    {currentSessionCourse.sesiAktif.status}
                  </span>
                  {totalOpenSessions > 1 && (
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                      {activeSessionIndex + 1} / {totalOpenSessions} sesi aktif
                    </span>
                  )}
                </div>

                <h2 className="mt-1.5 text-[17px] font-bold tracking-tight text-slate-800">
                  {currentSessionCourse.mataKuliah} · Pertemuan{" "}
                  {currentSessionCourse.sesiAktif.pertemuan}
                </h2>

                <p className="mt-0.5 text-[11px] text-slate-500">
                  {currentSessionCourse.sesiAktif.topik} ·{" "}
                  {currentSessionCourse.dosen} ·{" "}
                  {currentSessionCourse.sesiAktif.tanggal}
                </p>

                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  Batas presensi: {currentSessionCourse.sesiAktif.batasWaktu}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                navigate(`/mahasiswa/absensi/${currentSessionCourse.id}`)
              }
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#4F46E5] px-5 text-[12px] font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.99]"
            >
              <span>Presensi sekarang</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* Kontrol Navigasi Karousel (Muncul saat sesi terbuka > 1) */}
          {totalOpenSessions > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  {activeSessionCourses.map((courseItem, idx) => (
                    <button
                      key={courseItem.id}
                      type="button"
                      aria-label={`Lihat sesi ${courseItem.mataKuliah}`}
                      onClick={() => setActiveSessionIndex(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeSessionIndex
                          ? "w-5 bg-[#4F46E5]"
                          : "w-1.5 bg-slate-200 hover:bg-slate-300"
                      }`}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-slate-400">
                  {currentSessionCourse.mataKuliah}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Sesi terbuka sebelumnya"
                  onClick={handlePrevSession}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Sesi terbuka berikutnya"
                  onClick={handleNextSession}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3 Kartu Ringkasan Kehadiran Semester */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-slate-500">
              Mata kuliah diikuti
            </span>
            <BookOpen size={16} className="text-indigo-600" />
          </div>
          <p className="mt-3 text-[26px] font-bold tracking-tight text-slate-800">
            {globalStats.totalCourses}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {enrichedCourses[0]?.semester || "Semester aktif"} · {user?.kelas || "Mahasiswa"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-slate-500">
              Rata-rata kehadiran
            </span>
            <TrendingUp size={16} className="text-indigo-600" />
          </div>
          <p className="mt-3 text-[26px] font-bold tracking-tight text-indigo-600">
            {globalStats.avgAttendance}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Memenuhi syarat minimum 75% UAS
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-slate-500">
              Sesi aktif hari ini
            </span>
            <Clock size={16} className="text-indigo-600" />
          </div>
          <p className="mt-3 text-[26px] font-bold tracking-tight text-slate-800">
            {globalStats.activeSessionsCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {globalStats.activeSessionsCount > 0
              ? "Menunggu konfirmasi presensi"
              : "Semua sesi hari ini sudah diisi"}
          </p>
        </div>
      </div>

      {/* Bar Pencarian & Filter Mata Kuliah */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-md">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari mata kuliah, kode MK, atau dosen..."
            className="h-10 w-full rounded-xl border border-slate-200/90 bg-white pl-10 pr-4 text-[12px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>

        <div className="flex items-center gap-2 text-[12px]">
          {[
            { key: "semua", label: "Semua mata kuliah" },
            { key: "sesi_terbuka", label: "Sesi terbuka" },
          ].map((pill) => {
            const isActive = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setStatusFilter(pill.key)}
                className={`h-9 rounded-xl px-3.5 font-semibold transition ${
                  isActive
                    ? "bg-[#4F46E5] text-white shadow-2xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid Kartu Mata Kuliah (2 Kolom) */}
      {isLoading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-12 text-center text-[13px] text-slate-400">
          Memuat data kelas dari database...
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 py-10 text-center text-[13px] text-rose-700">
          {error}
        </div>
      ) : filteredCourses.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-12 text-center text-[13px] text-slate-400">
          Belum ada kelas yang diikuti. Tunggu undangan dosen atau gabung menggunakan kode kelas.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredCourses.map((course) => {
            const hasOpenSession = Boolean(course.sesiAktif);
            const isSafe = course.stats.persentase >= 75;

            return (
              <div
                key={course.id}
                onClick={() => navigate(`/mahasiswa/absensi/${course.id}`)}
                className={`group cursor-pointer rounded-2xl border bg-white p-5 transition hover:shadow-sm sm:p-6 ${
                  hasOpenSession
                    ? "border-indigo-300/90 hover:border-indigo-400"
                    : "border-slate-200/80 hover:border-indigo-200"
                }`}
              >
                {/* Header Kartu Matkul */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">
                      {course.kodeMk} · {course.kelas}
                    </p>
                    <h3 className="mt-1 text-[17px] font-bold tracking-tight text-slate-800 group-hover:text-indigo-600">
                      {course.mataKuliah}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {course.dosen}
                    </p>
                  </div>

                  {hasOpenSession ? (
                    <span className="shrink-0 rounded-md bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                      Sesi terbuka · P{course.sesiAktif.pertemuan}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">
                      <CheckCircle2 size={11} className="text-emerald-600" />
                      <span>Terjadwal</span>
                    </span>
                  )}
                </div>

                {/* Progress Bar Kehadiran */}
                <div className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[24px] font-bold tracking-tight text-indigo-600">
                      {course.stats.persentase}%
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {course.stats.hadirCount} dari {course.stats.totalSelesai}{" "}
                      pertemuan hadir
                    </span>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isSafe ? "bg-[#4F46E5]" : "bg-amber-500"
                      }`}
                      style={{ width: `${course.stats.persentase}%` }}
                    />
                  </div>
                </div>

                {/* Rincian Mini & Aksi Detail */}
                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-500">
                    <span>
                      Hadir:{" "}
                      <strong className="text-slate-700">
                        {course.stats.hadirCount}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Izin:{" "}
                      <strong className="text-slate-700">
                        {course.stats.izinCount}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Sakit:{" "}
                      <strong className="text-slate-700">
                        {course.stats.sakitCount}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Alpa:{" "}
                      <strong className="text-slate-700">
                        {course.stats.alpaCount}
                      </strong>
                    </span>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-indigo-600 transition-transform group-hover:translate-x-0.5">
                    <span>Detail</span>
                    <ArrowRight size={13} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showJoinModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleJoinCourse}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-slate-800">Gabung Kelas via Kode</h3>
              <button
                type="button"
                onClick={() => setShowJoinModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-bold text-slate-700">
                Kode Kelas
              </label>
              <input
                type="text"
                value={kodeKelasInput}
                onChange={(e) => setKodeKelasInput(e.target.value.toUpperCase())}
                placeholder="Contoh: IF203-TI3A"
                className="h-10 w-full rounded-xl border border-slate-200 px-3.5 font-mono text-[12px] uppercase outline-none focus:border-indigo-500"
              />
              {joinError && <p className="mt-1.5 text-[11px] text-rose-600">{joinError}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowJoinModal(false)}
                className="h-9 rounded-xl border border-slate-200 px-4 text-[12px] font-semibold text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isJoining}
                className="h-9 rounded-xl bg-[#4F46E5] px-4 text-[12px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isJoining ? "Memproses..." : "Gabung"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}