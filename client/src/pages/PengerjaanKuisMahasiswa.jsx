import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Timer,
  Info,
  ArrowLeft,
  ArrowRight,
  ListChecks,
  Send,
  CheckCircle2,
  X,
  AlertCircle,
  ShieldAlert,
  Maximize2,
  BookOpen,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  getQuizById,
  startQuiz,
  logViolation as logViolationApi,
  submitQuiz as submitQuizApi,
} from "../services/kuisService";

const OPSI_HURUF = ["A", "B", "C", "D"];

export default function PengerjaanKuisMahasiswa() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const sessionKey = `nugasyuk_kuis_session_${id}`;

  const [quizData, setQuizData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [currentNomor, setCurrentNomor] = useState(1);
  const [answers, setAnswers] = useState({});
  const [endTime, setEndTime] = useState(null);
  const [startedAtMs, setStartedAtMs] = useState(Date.now());
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [violationCount, setViolationCount] = useState(0);
  const [violationLogs, setViolationLogs] = useState([]);
  const [warningModal, setWarningModal] = useState(null);
  const isSubmittingRef = useRef(false);
  const lastViolationTimeRef = useRef(0);
  const inFlightQuizIdRef = useRef(null);

  const [lastSavedTime, setLastSavedTime] = useState("Baru dimulai");
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

  useEffect(() => {
    if (inFlightQuizIdRef.current === id) return;
    inFlightQuizIdRef.current = id;

    let active = true;
    const initExam = async () => {
      setLoading(true);
      setLoadError("");
      try {
        const [quizRes, startRes] = await Promise.all([
          getQuizById(id),
          startQuiz(id),
        ]);
        if (!active) return;

        const q = quizRes?.data;
        const attempt = startRes?.data;

        if (!q || !attempt) {
          setLoadError("Data kuis tidak ditemukan.");
          return;
        }

        const mappedSoal = (attempt.soal || q.questions || q.soal || []).map((s, idx) => ({
          nomor: idx + 1,
          tipe: s.tipe === "pg" ? "pilihan_ganda" : "esai",
          poin: s.bobot || 20,
          pertanyaan: s.tanya,
          opsi: (s.opsi || []).map((text, oIdx) => ({
            key: OPSI_HURUF[oIdx] || String(oIdx + 1),
            text,
          })),
        }));

        const durasiMenit = q.durasi || q.durasiMenit || 30;
        const startTimeMs = attempt.startedAt ? new Date(attempt.startedAt).getTime() : Date.now();
        const closeMs = q.waktuTutup ? new Date(q.waktuTutup).getTime() : startTimeMs + durasiMenit * 60 * 1000;
        const calculatedEnd = Math.min(closeMs, startTimeMs + durasiMenit * 60 * 1000);

        let savedAnswers = {};
        try {
          const raw = localStorage.getItem(sessionKey);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed.answers) savedAnswers = parsed.answers;
          }
        } catch {
          // ignore
        }

        setQuizData({
          id: q.id,
          mataKuliah: q.mataKuliah || q.course?.nama || "Mata Kuliah",
          judul: q.judul,
          totalSoal: mappedSoal.length,
          nilaiMaksimal: mappedSoal.reduce((acc, item) => acc + (item.poin || 0), 0),
          mulaiPukul: new Date(startTimeMs).toLocaleTimeString("id-ID", {
            hour: "2-digit",
            minute: "2-digit",
          }).replace(".", ":") + " WIB",
          durasiDetikAwal: durasiMenit * 60,
          soal: mappedSoal,
        });
        setStartedAtMs(startTimeMs);
        setEndTime(calculatedEnd);
        setSecondsLeft(Math.max(0, Math.floor((calculatedEnd - Date.now()) / 1000)));
        setAnswers(savedAnswers);
        setViolationCount(attempt.violationCount || 0);
        setViolationLogs(attempt.violationLogs || []);
      } catch (err) {
        if (!active) return;
        const msg = err?.response?.data?.message || err?.message || "Gagal memuat kuis.";
        if (msg.toLowerCase().includes("sudah dikerjakan")) {
          navigate(`/mahasiswa/kuis/${id}/hasil`, { replace: true });
          return;
        }
        setLoadError(msg);
      } finally {
        if (active) setLoading(false);
      }
    };

    initExam();
    return () => {
      active = false;
      inFlightQuizIdRef.current = null;
    };
  }, [id, navigate, sessionKey]);

  const currentSoal = useMemo(() => {
    if (!quizData?.soal?.length) return null;
    return quizData.soal.find((s) => s.nomor === currentNomor) || quizData.soal[0];
  }, [quizData, currentNomor]);

  useEffect(() => {
    if (isSubmittingRef.current || !endTime) return;
    localStorage.setItem(
      sessionKey,
      JSON.stringify({
        endTime,
        answers,
        violationCount,
        violationLogs,
      })
    );
  }, [answers, violationCount, violationLogs, endTime, sessionKey]);

  const recordViolation = useCallback(
    (category, reason, isScreenshotOverride = false) => {
      if (isSubmittingRef.current || !quizData) return;
      const now = Date.now();
      const timeDiff = now - lastViolationTimeRef.current;

      const timeStr = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      if (isScreenshotOverride && timeDiff < 1000) {
        setViolationLogs((prev) => {
          if (prev.length === 0) return [{ category, reason, waktu: timeStr }];
          const updated = [...prev];
          updated[updated.length - 1] = { category, reason, waktu: timeStr };
          return updated;
        });
        setWarningModal(reason);
        logViolationApi(id, category, reason).catch(() => {});
        return;
      }

      if (timeDiff < 1500) return;
      lastViolationTimeRef.current = now;

      setViolationCount((prev) => prev + 1);
      setViolationLogs((prev) => [...prev, { category, reason, waktu: timeStr }]);
      setWarningModal(reason);
      logViolationApi(id, category, reason).catch(() => {});
    },
    [id, quizData]
  );

  useEffect(() => {
    if (!quizData) return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation("Pindah Tab", "Terdeteksi berpindah tab atau meminimalkan browser.");
      }
    };

    const handleWindowBlur = () => {
      recordViolation("Pindah Tab", "Terdeteksi meninggalkan jendela ujian atau membuka panel samping.");
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !isSubmittingRef.current) {
        recordViolation("Keluar Fullscreen", "Terdeteksi keluar dari mode layar penuh (Fullscreen).");
      }
    };

    const preventClipboard = (e) => {
      e.preventDefault();
      recordViolation(
        "Percobaan Copy-Paste",
        `Percobaan melakukan ${e.type.toUpperCase()} atau klik kanan diblokir.`
      );
    };

    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && ["c", "v", "x", "u", "p", "s"].includes(e.key.toLowerCase())) {
        e.preventDefault();
        recordViolation(
          "Percobaan Copy-Paste",
          `Shortcut keyboard (${e.key.toUpperCase()}) tidak diizinkan selama ujian.`
        );
      }

      if (
        e.key === "F12" ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ["i", "j", "c"].includes(e.key.toLowerCase()))
      ) {
        e.preventDefault();
        recordViolation("Developer Tools", "Percobaan membuka Developer Tools terdeteksi.");
      }

      if ((e.metaKey || e.ctrlKey) && e.shiftKey && ["s", "3", "4", "5"].includes(e.key.toLowerCase())) {
        recordViolation("Screenshot", "Terdeteksi kombinasi tombol tangkapan layar (Screenshot).", true);
      }
    };

    const handleKeyUp = (e) => {
      if (e.key === "PrintScreen") {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("").catch(() => {});
        }
        recordViolation("Screenshot", "Terdeteksi menekan tombol PrintScreen (Screenshot).", true);
      }
    };

    const handleResize = () => {
      if (document.fullscreenElement) {
        const widthDiff = Math.abs(window.screen.width - window.innerWidth);
        if (widthDiff > 150) {
          recordViolation(
            "Panel AI / Split Screen",
            "Terdeteksi membuka panel samping browser (Sidebar AI / Split Screen)."
          );
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("copy", preventClipboard);
    document.addEventListener("cut", preventClipboard);
    document.addEventListener("paste", preventClipboard);
    document.addEventListener("contextmenu", preventClipboard);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("copy", preventClipboard);
      document.removeEventListener("cut", preventClipboard);
      document.removeEventListener("paste", preventClipboard);
      document.removeEventListener("contextmenu", preventClipboard);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("resize", handleResize);
    };
  }, [quizData, recordViolation]);

  const handleReEnterFullscreen = async () => {
    setWarningModal(null);
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (e) {
      console.warn("Gagal masuk fullscreen:", e);
    }
  };

  const handleFinalSubmit = useCallback(async () => {
    if (isSubmittingRef.current || !quizData) return;
    isSubmittingRef.current = true;
    setIsSubmitting(true);
    setShowConfirmSubmit(false);
    setShowReviewModal(false);
    localStorage.removeItem(sessionKey);

    const elapsedSecs = Math.max(1, Math.floor((Date.now() - startedAtMs) / 1000));

    const payloadAnswers = {};
    quizData.soal.forEach((s, idx) => {
      const val = answers[s.nomor];
      if (s.tipe === "pilihan_ganda") {
        const optIdx = OPSI_HURUF.indexOf(val);
        payloadAnswers[idx] = {
          pilihanIndex: optIdx >= 0 ? optIdx : null,
        };
      } else {
        payloadAnswers[idx] = {
          jawabanEsai: typeof val === "string" ? val : "",
        };
      }
    });

    try {
      await submitQuizApi(id, {
        answers: payloadAnswers,
        elapsedSecs,
      });
    } catch (err) {
      console.error("Gagal submit kuis:", err);
    }

    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }

    navigate(`/mahasiswa/kuis/${id}/hasil`, { replace: true });
  }, [answers, id, navigate, quizData, sessionKey, startedAtMs]);

  useEffect(() => {
    if (!endTime) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        handleFinalSubmit();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [endTime, handleFinalSubmit]);

  useEffect(() => {
    window.history.pushState({ examLock: true }, "", window.location.href);

    const handlePopState = () => {
      if (isSubmittingRef.current) return;
      window.history.pushState({ examLock: true }, "", window.location.href);
      recordViolation(
        "Navigasi Keluar (Back)",
        "Terdeteksi menekan tombol Kembali (Back browser / tombol samping mouse)."
      );
    };

    const handleMouseDown = (e) => {
      if (e.button === 3 || e.button === 4) {
        e.preventDefault();
        recordViolation(
          "Navigasi Keluar (Back)",
          "Tombol navigasi tambahan pada mouse dinonaktifkan selama ujian."
        );
      }
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("mousedown", handleMouseDown);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("mousedown", handleMouseDown);
    };
  }, [recordViolation]);

  const formattedTime = useMemo(() => {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }, [secondsLeft]);

  const triggerAutoSave = () => {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    setLastSavedTime(`${hh}.${mm}.${ss} WIB`);
  };

  const handleSelectOption = (optionKey) => {
    setAnswers((prev) => ({ ...prev, [currentNomor]: optionKey }));
    triggerAutoSave();
  };

  const handleEssayChange = (text) => {
    setAnswers((prev) => ({ ...prev, [currentNomor]: text }));
    triggerAutoSave();
  };

  const isSoalAnswered = useCallback(
    (nomor) => {
      const val = answers[nomor];
      return typeof val === "string" && val.trim().length > 0;
    },
    [answers]
  );

  const { answeredCount, unansweredList } = useMemo(() => {
    if (!quizData?.soal) return { answeredCount: 0, unansweredList: [] };
    let count = 0;
    const unanswered = [];
    quizData.soal.forEach((s) => {
      if (isSoalAnswered(s.nomor)) count += 1;
      else unanswered.push(s.nomor);
    });
    return { answeredCount: count, unansweredList: unanswered };
  }, [quizData, isSoalAnswered]);

  const unansweredInfoText = useMemo(() => {
    if (unansweredList.length === 0) {
      return "Semua soal telah terjawab. Silakan tinjau kembali sebelum mengirim.";
    }
    if (unansweredList.length === 1) {
      return `Soal ${unansweredList[0]} belum dijawab. Klik nomor untuk memeriksa jawaban.`;
    }
    const last = unansweredList[unansweredList.length - 1];
    const rest = unansweredList.slice(0, -1).join(", ");
    return `Soal ${rest} dan ${last} belum dijawab. Klik nomor untuk memeriksa jawaban.`;
  }, [unansweredList]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-xs text-slate-500">
        Menyiapkan ruang ujian dari database...
      </div>
    );
  }

  if (loadError || !quizData || !currentSoal) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-4">
          <p className="text-sm font-bold text-slate-800">{loadError || "Kuis tidak tersedia"}</p>
          <button
            type="button"
            onClick={() => navigate("/mahasiswa/kuis")}
            className="inline-flex items-center gap-2 rounded-xl bg-[#4F46E5] px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke daftar kuis</span>
          </button>
        </div>
      </div>
    );
  }

  const studentLabel = `${user?.namaLengkap || user?.name || "Mahasiswa"} (${user?.nimOrNip || user?.nim || "-"}) · ${user?.kelas || "-"}`;

  return (
    <div className="min-h-screen select-none bg-[#F8FAFC] font-['Plus_Jakarta_Sans',sans-serif] text-slate-800">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white px-6 py-3.5 shadow-2xs lg:px-10">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4F46E5] text-white">
              <BookOpen size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[15px] font-bold text-slate-800">NugasYuk</span>
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                  Mode Fokus Aktif
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{studentLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
                violationCount > 0
                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              <ShieldAlert size={14} />
              <span>
                {violationCount > 0
                  ? `Pelanggaran tercatat: ${violationCount}x`
                  : "Pengawasan aktif · 0 pelanggaran"}
              </span>
            </div>

            {!document.fullscreenElement && (
              <button
                type="button"
                onClick={handleReEnterFullscreen}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Maximize2 size={13} />
                <span>Layar penuh</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] space-y-5 px-6 py-7 lg:px-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[24px] font-bold tracking-tight text-slate-800 sm:text-[26px]">
              {quizData.judul}
            </h1>
            <p className="mt-1 text-[12px] text-slate-500">
              {quizData.mataKuliah} · {quizData.totalSoal} soal · Nilai maksimal {quizData.nilaiMaksimal} · Dimulai pukul {quizData.mulaiPukul}
            </p>
          </div>

          <div
            className={`inline-flex items-center gap-2 self-start rounded-xl px-4 py-2.5 text-[14px] font-bold sm:self-auto ${
              secondsLeft <= 300
                ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            <Timer size={18} />
            <span>{formattedTime} tersisa</span>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-2xl bg-indigo-50/75 px-4 py-3.5 sm:items-center">
          <Info size={18} className="mt-0.5 shrink-0 text-indigo-600 sm:mt-0" />
          <div>
            <p className="text-[12px] font-bold text-slate-800">
              Jawaban tersimpan otomatis · Terakhir disimpan {lastSavedTime}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Fitur salin-tempel (copy-paste) dinonaktifkan. Tetap berada di layar penuh hingga jawaban dikirim.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-semibold text-slate-500">
                  Soal {currentSoal.nomor} · {currentSoal.tipe === "pilihan_ganda" ? "Pilihan ganda" : "Esai"}
                </span>
                <span className="text-[12px] font-bold text-indigo-600">
                  {currentSoal.poin} poin
                </span>
              </div>

              <h2 className="mt-4 text-[16px] font-medium leading-relaxed text-slate-800 sm:text-[17px]">
                {currentSoal.pertanyaan}
              </h2>

              {currentSoal.tipe === "pilihan_ganda" && (
                <div className="mt-6 space-y-3">
                  {currentSoal.opsi.map((option) => {
                    const isSelected = answers[currentSoal.nomor] === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => handleSelectOption(option.key)}
                        className={`flex w-full items-center gap-3.5 rounded-xl border px-4 py-3.5 text-left transition ${
                          isSelected
                            ? "border-indigo-500 bg-indigo-50/50 text-slate-900 ring-2 ring-indigo-500/10"
                            : "border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50/60"
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                            isSelected ? "border-indigo-600 bg-white" : "border-slate-300 bg-white"
                          }`}
                        >
                          {isSelected && <span className="h-2 w-2 rounded-full bg-indigo-600" />}
                        </span>

                        <span className="text-[13px] font-medium">
                          <strong className="mr-1.5 font-semibold">{option.key}.</strong>
                          {option.text}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {currentSoal.tipe === "esai" && (
                <div className="mt-6">
                  <label htmlFor="jawaban-esai" className="mb-2 block text-[12px] font-bold text-slate-700">
                    Jawaban Anda
                  </label>
                  <textarea
                    id="jawaban-esai"
                    rows={6}
                    value={answers[currentSoal.nomor] || ""}
                    onChange={(e) => handleEssayChange(e.target.value)}
                    placeholder="Ketik jawaban Anda secara langsung di sini (paste dinonaktifkan)..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-4 text-[13px] leading-relaxed text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                  />
                  <p className="mt-2 text-[11px] text-slate-400">
                    Jawaban tersimpan otomatis · {(answers[currentSoal.nomor] || "").length} karakter
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={currentNomor === 1}
                  onClick={() => setCurrentNomor((prev) => Math.max(1, prev - 1))}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <ArrowLeft size={15} />
                  <span>Soal sebelumnya</span>
                </button>

                {currentNomor < quizData.totalSoal && (
                  <button
                    type="button"
                    onClick={() => setCurrentNomor((prev) => Math.min(quizData.totalSoal, prev + 1))}
                    className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
                  >
                    <span>Soal selanjutnya</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setShowReviewModal(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-[12px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
              >
                <ListChecks size={15} />
                <span>Tinjau semua jawaban</span>
              </button>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
              <h3 className="text-[15px] font-bold text-slate-800">Navigasi soal</h3>

              <div className="mt-4 grid grid-cols-5 gap-2.5">
                {quizData.soal.map((s) => {
                  const answered = isSoalAnswered(s.nomor);
                  const isCurrent = s.nomor === currentNomor;

                  return (
                    <button
                      key={s.nomor}
                      type="button"
                      onClick={() => setCurrentNomor(s.nomor)}
                      className={`flex h-10 w-full items-center justify-center rounded-xl text-[13px] font-bold transition ${
                        answered
                          ? "bg-[#4F46E5] text-white"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      } ${isCurrent ? "ring-2 ring-slate-900 ring-offset-2" : ""}`}
                    >
                      {s.nomor}
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-[11px] font-medium text-slate-600">
                {answeredCount} dari {quizData.totalSoal} soal terjawab
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#4F46E5] transition-all duration-300"
                  style={{ width: `${(answeredCount / (quizData.totalSoal || 1)) * 100}%` }}
                />
              </div>

              <div className="mt-3.5 flex items-center gap-2 text-[10px] font-semibold">
                <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-indigo-600">Terjawab</span>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-500">
                  Belum dijawab
                </span>
              </div>

              <p className="mt-3.5 text-[11px] leading-relaxed text-slate-400">{unansweredInfoText}</p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6">
              <h3 className="text-[15px] font-bold text-slate-800">Selesaikan kuis</h3>
              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                Setelah jawaban dikirim, Anda tidak dapat mengubahnya. Pastikan semua soal sudah terjawab.
              </p>

              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirmSubmit(true)}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#4F46E5] text-[12px] font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send size={15} />
                <span>{isSubmitting ? "Mengirim..." : "Kirim jawaban"}</span>
              </button>

              <p className="mt-3 text-center text-[10px] leading-relaxed text-slate-400">
                PG dinilai otomatis. Nilai esai menunggu pemeriksaan dosen.
              </p>
            </div>
          </div>
        </div>
      </main>

      {warningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border-2 border-rose-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
                <ShieldAlert size={24} />
              </div>
              <div>
                <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                  Peringatan Pengawasan ({violationCount}x)
                </span>
                <h3 className="mt-0.5 text-[16px] font-bold text-slate-800">
                  Aktivitas Pelanggaran Ujian Terdeteksi
                </h3>
              </div>
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-slate-600">
              {warningModal} Tindakan ini telah{" "}
              <strong className="text-rose-600">dicatat ke dalam log pengawasan ujian</strong>{" "}
              dan dilaporkan kepada dosen pengampu mata kuliah.
            </p>

            <button
              type="button"
              onClick={handleReEnterFullscreen}
              className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 text-[12px] font-semibold text-white shadow-sm transition hover:bg-rose-700"
            >
              <Maximize2 size={15} />
              <span>Saya Mengerti &amp; Kembali ke Layar Penuh</span>
            </button>
          </div>
        </div>
      )}

      {showReviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-[16px] font-bold text-slate-800">Tinjau semua jawaban</h3>
                <p className="text-[11px] text-slate-400">
                  Klik nomor soal untuk kembali dan mengubah jawaban
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 max-h-[340px] space-y-2.5 overflow-y-auto pr-1">
              {quizData.soal.map((s) => {
                const answered = isSoalAnswered(s.nomor);
                const val = answers[s.nomor];
                return (
                  <button
                    key={s.nomor}
                    type="button"
                    onClick={() => {
                      setCurrentNomor(s.nomor);
                      setShowReviewModal(false);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/30"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-[12px] font-bold text-slate-800">
                        Soal {s.nomor}{" "}
                        <span className="font-normal text-slate-400">
                          · {s.tipe === "pilihan_ganda" ? "Pilihan ganda" : "Esai"}
                        </span>
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">
                        {answered
                          ? s.tipe === "pilihan_ganda"
                            ? `Jawaban dipilih: Opsi ${val}`
                            : val
                          : "Belum ada jawaban"}
                      </p>
                    </div>

                    {answered ? (
                      <span className="shrink-0 rounded-md bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-600">
                        Terjawab
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-md bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                        Kosong
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="h-10 rounded-xl border border-slate-200 px-4 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                Lanjut kerjakan
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowReviewModal(false);
                  setShowConfirmSubmit(true);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-[12px] font-semibold text-white hover:bg-indigo-700"
              >
                <Send size={14} />
                <span>Kirim jawaban</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {showConfirmSubmit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  unansweredList.length > 0
                    ? "bg-amber-50 text-amber-600"
                    : "bg-indigo-50 text-indigo-600"
                }`}
              >
                {unansweredList.length > 0 ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-slate-800">Kirim jawaban kuis?</h3>
                <p className="text-[11px] text-slate-500">
                  {answeredCount} dari {quizData.totalSoal} soal terjawab
                </p>
              </div>
            </div>

            <p className="mt-4 text-[12px] leading-relaxed text-slate-600">
              {unansweredList.length > 0
                ? `Masih ada ${unansweredList.length} soal yang belum dijawab (Soal ${unansweredList.join(", ")}). Setelah dikirim, jawaban tidak dapat diubah lagi.`
                : "Semua soal sudah terjawab. Setelah dikirim, jawaban akan dikunci dan langsung diproses."}
            </p>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowConfirmSubmit(false)}
                className="h-10 rounded-xl border border-slate-200 px-4 text-[12px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                Periksa kembali
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleFinalSubmit}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#4F46E5] px-4 text-[12px] font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send size={14} />
                <span>{isSubmitting ? "Mengirim..." : "Ya, kirim sekarang"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}