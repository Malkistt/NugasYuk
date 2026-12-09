import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from "react";
import {
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  Info,
  FileText,
  UploadCloud,
  Upload,
  RefreshCw,
  CheckCircle2,
  X,
  Clock,
  Bold,
  Italic,
  Underline,
  List,
  ListOrdered,
  Link as LinkIcon,
  RemoveFormatting,
} from "lucide-react";
import tugasService from "../services/tugasService";
import { resolveFileUrl } from "../services/api";

const MAX_SUBMISSION_CHARS = 10000;

const stripUnsafeHtml = (html = "") => {
  if (!html) return "";
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<(iframe|object|embed|style)[\s\S]*?>[\s\S]*?<\/\1>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
};

const htmlToPlainText = (html = "") => {
  if (!html) return "";
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.textContent || div.innerText || "").replace(/\u00A0/g, " ");
};

const escapeHtml = (t) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const normalizeUrl = (raw) => {
  const v = raw.trim();
  if (!v) return null;
  const withScheme = /^(https?:\/\/|mailto:)/i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    if (!["http:", "https:", "mailto:"].includes(u.protocol)) return null;
    if (u.protocol !== "mailto:" && !u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return withScheme;
  } catch {
    return null;
  }
};

const BLOCK_TAGS = new Set(["DIV", "P", "UL", "OL", "LI", "BLOCKQUOTE"]);

const DetailedTextEditor = ({ value, onChange, required, placeholder }) => {
  const editorRef = useRef(null);
  const urlInputRef = useRef(null);
  const savedRange = useRef(null);

  const [fmt, setFmt] = useState({
    bold: false,
    italic: false,
    underline: false,
    ul: false,
    ol: false,
    link: false,
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkText, setLinkText] = useState("");
  const [needsLinkText, setNeedsLinkText] = useState(false);
  const [linkEditing, setLinkEditing] = useState(false);
  const [linkError, setLinkError] = useState("");

  const plainText = useMemo(() => htmlToPlainText(value).trim(), [value]);
  const charCount = plainText.length;
  const wordCount = plainText ? plainText.split(/\s+/).filter(Boolean).length : 0;
  const isOverLimit = charCount > MAX_SUBMISSION_CHARS;

  useLayoutEffect(() => {
    const el = editorRef.current;
    if (el && el.innerHTML !== value && document.activeElement !== el) {
      el.innerHTML = value || "";
    }
  }, [value]);

  const getRange = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return null;
    const r = sel.getRangeAt(0);
    return editorRef.current && editorRef.current.contains(r.commonAncestorContainer) ? r : null;
  };

  const anchorOf = (r) => {
    if (!r) return null;
    const n = r.commonAncestorContainer;
    const el = n.nodeType === 1 ? n : n.parentElement;
    const a = el ? el.closest("a") : null;
    return a && editorRef.current && editorRef.current.contains(a) ? a : null;
  };

  const updateFmt = () => {
    const r = getRange();
    if (!r) return;
    setFmt({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      ul: document.queryCommandState("insertUnorderedList"),
      ol: document.queryCommandState("insertOrderedList"),
      link: Boolean(anchorOf(r)),
    });
  };

  useEffect(() => {
    document.addEventListener("selectionchange", updateFmt);
    return () => document.removeEventListener("selectionchange", updateFmt);
  }, []);

  const wrapRootInlines = () => {
    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    const r = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
    const saved =
      r && el.contains(r.startContainer)
        ? { sc: r.startContainer, so: r.startOffset, ec: r.endContainer, eo: r.endOffset }
        : null;

    let run = [];
    let firstWrapper = null;
    const flush = () => {
      if (!run.length) return;
      const d = document.createElement("div");
      el.insertBefore(d, run[0]);
      run.forEach((n) => d.appendChild(n));
      if (!firstWrapper) firstWrapper = d;
      run = [];
    };
    Array.from(el.childNodes).forEach((n) => {
      if (n.nodeType === 1 && BLOCK_TAGS.has(n.nodeName)) flush();
      else run.push(n);
    });
    flush();

    if (firstWrapper && saved) {
      const nr = document.createRange();
      if (saved.sc === el) {
        nr.setStart(firstWrapper, 0);
        nr.collapse(true);
      } else {
        nr.setStart(saved.sc, saved.so);
        nr.setEnd(saved.ec, saved.eo);
      }
      sel.removeAllRanges();
      sel.addRange(nr);
    }
  };

  const emit = () => {
    const el = editorRef.current;
    if (!el) return;
    wrapRootInlines();
    const empty = !htmlToPlainText(el.innerHTML).trim() && !el.querySelector("li");
    onChange(empty ? "" : el.innerHTML);
  };

  const exec = (cmd, arg) => {
    if (editorRef.current) editorRef.current.focus();
    wrapRootInlines();
    document.execCommand(cmd, false, arg);
    emit();
    updateFmt();
  };

  const restoreSelection = () => {
    if (editorRef.current) editorRef.current.focus();
    if (savedRange.current) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRange.current);
    }
  };

  const openLink = () => {
    let r = getRange();
    if (!r && editorRef.current) {
      editorRef.current.focus();
      r = getRange();
    }
    if (!r) return;
    savedRange.current = r.cloneRange();
    const a = anchorOf(r);
    setLinkEditing(Boolean(a));
    setLinkUrl(a ? a.getAttribute("href") || "" : "");
    setLinkText("");
    setNeedsLinkText(r.collapsed && !a);
    setLinkError("");
    setLinkOpen(true);
  };

  useEffect(() => {
    if (linkOpen && urlInputRef.current) {
      urlInputRef.current.focus();
    }
  }, [linkOpen]);

  const closeLink = () => {
    setLinkOpen(false);
    setLinkError("");
    restoreSelection();
  };

  const applyLink = () => {
    const url = normalizeUrl(linkUrl);
    if (!url) {
      setLinkError("Masukkan URL valid, misalnya https://contoh.com");
      return;
    }
    restoreSelection();
    const r = getRange();
    const a = anchorOf(r);
    if (a) {
      a.setAttribute("href", url);
    } else if (r && r.collapsed) {
      const teks = linkText.trim() || url;
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${escapeHtml(url)}">${escapeHtml(teks)}</a>&nbsp;`
      );
    } else {
      document.execCommand("createLink", false, url);
    }
    if (editorRef.current) {
      editorRef.current.querySelectorAll("a").forEach((el) => {
        el.setAttribute("target", "_blank");
        el.setAttribute("rel", "noopener noreferrer");
      });
    }
    setLinkOpen(false);
    setLinkError("");
    emit();
    updateFmt();
  };

  const removeLink = () => {
    restoreSelection();
    const a = anchorOf(getRange());
    if (a) {
      const nr = document.createRange();
      nr.selectNodeContents(a);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(nr);
      document.execCommand("unlink");
    }
    setLinkOpen(false);
    emit();
    updateFmt();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const teks = e.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, teks);
    emit();
  };

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openLink();
    }
  };

  const btnCls = (active) =>
    `p-1.5 rounded-lg transition-colors cursor-pointer ${
      active
        ? "bg-white text-indigo-600 shadow-xs"
        : "text-slate-500 hover:bg-white hover:text-slate-800"
    }`;
  const keepFocus = (e) => e.preventDefault();

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white overflow-hidden focus-within:border-indigo-500 focus-within:ring-4 focus-within:ring-indigo-500/10 transition">
      {/* Toolbar Format Detail */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-2.5 py-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            title="Tebal (Ctrl+B)"
            onMouseDown={keepFocus}
            onClick={() => exec("bold")}
            className={btnCls(fmt.bold)}
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            title="Miring (Ctrl+I)"
            onMouseDown={keepFocus}
            onClick={() => exec("italic")}
            className={btnCls(fmt.italic)}
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            title="Garis bawah (Ctrl+U)"
            onMouseDown={keepFocus}
            onClick={() => exec("underline")}
            className={btnCls(fmt.underline)}
          >
            <Underline size={14} />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <button
            type="button"
            title="Daftar poin"
            onMouseDown={keepFocus}
            onClick={() => exec("insertUnorderedList")}
            className={btnCls(fmt.ul)}
          >
            <List size={14} />
          </button>
          <button
            type="button"
            title="Daftar bernomor"
            onMouseDown={keepFocus}
            onClick={() => exec("insertOrderedList")}
            className={btnCls(fmt.ol)}
          >
            <ListOrdered size={14} />
          </button>
          <span className="mx-1 h-4 w-px bg-slate-200" />
          <button
            type="button"
            title="Sisipkan tautan (Ctrl+K)"
            onMouseDown={keepFocus}
            onClick={openLink}
            className={btnCls(fmt.link || linkOpen)}
          >
            <LinkIcon size={14} />
          </button>
          <button
            type="button"
            title="Hapus format teks"
            onMouseDown={keepFocus}
            onClick={() => exec("removeFormat")}
            className={btnCls(false)}
          >
            <RemoveFormatting size={14} />
          </button>
        </div>

        <span className="text-[10px] font-medium text-slate-400">
          Format detail · Paragraf, poin &amp; tautan
        </span>
      </div>

      {/* Panel Input Link */}
      {linkOpen && (
        <div className="border-b border-slate-100 bg-slate-50/40 p-2.5 space-y-2">
          {needsLinkText && (
            <input
              type="text"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              placeholder="Teks tampilan tautan (opsional)"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-800 outline-none focus:border-indigo-500"
            />
          )}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              ref={urlInputRef}
              type="text"
              value={linkUrl}
              onChange={(e) => {
                setLinkUrl(e.target.value);
                if (linkError) setLinkError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  applyLink();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  closeLink();
                }
              }}
              placeholder="https://contoh.com"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] text-slate-800 outline-none focus:border-indigo-500"
            />
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={applyLink}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-indigo-700"
              >
                {linkEditing ? "Perbarui" : "Terapkan"}
              </button>
              {linkEditing && (
                <button
                  type="button"
                  onClick={removeLink}
                  className="px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:underline"
                >
                  Hapus
                </button>
              )}
              <button
                type="button"
                onClick={closeLink}
                className="px-2 py-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                Batal
              </button>
            </div>
          </div>
          {linkError && <p className="text-[10px] text-rose-500">{linkError}</p>}
        </div>
      )}

      {/* Area Ketik */}
      <div className="relative p-3.5">
        {charCount === 0 && (
          <span className="pointer-events-none absolute left-3.5 top-3.5 text-[12px] text-slate-400">
            {placeholder}
          </span>
        )}
        <div
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-required={required}
          contentEditable
          suppressContentEditableWarning
          onInput={emit}
          onPaste={handlePaste}
          onDrop={(e) => e.preventDefault()}
          onKeyDown={handleKeyDown}
          className="min-h-[120px] max-h-[320px] resize-y overflow-auto text-[12px] leading-relaxed text-slate-800 outline-none [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-indigo-600 [&_a]:underline [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
        />
      </div>

      {/* Footer Statistik Kata & Karakter */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/50 px-3.5 py-2 text-[10px]">
        <span className="text-slate-400">
          {charCount > 0 ? "Draf tersimpan otomatis di perangkat ini" : "Mendukung ringkasan, analisis, atau jawaban lengkap"}
        </span>
        <span className={`font-semibold ${isOverLimit ? "text-rose-600" : "text-slate-500"}`}>
          {wordCount} kata · {charCount.toLocaleString("id-ID")} / {MAX_SUBMISSION_CHARS.toLocaleString("id-ID")} karakter
        </span>
      </div>
    </div>
  );
};

export default function TugasMahasiswa() {
  const [tugasList, setTugasList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState("semua");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMk, setSelectedMk] = useState("Semua mata kuliah");
  const [sortBy, setSortBy] = useState("terdekat");

  // State interaksi pengumpulan (Berkas / Tautan / Teks Detail)
  const [lampiranMode, setLampiranMode] = useState("berkas"); // 'berkas' | 'tautan'
  const [selectedFile, setSelectedFile] = useState(null);
  const [submissionLink, setSubmissionLink] = useState("");
  const [submissionText, setSubmissionText] = useState("");
  const [removeOldAttachment, setRemoveOldAttachment] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [toastMsg, setToastMsg] = useState("");
  const fileInputRef = useRef(null);

  const fetchTugas = async () => {
    try {
      setLoading(true);
      const res = await tugasService.getStudentAssignments();
      const items = Array.isArray(res && res.data) ? res.data : [];
      setTugasList(items);
      if (items.length > 0) {
        setSelectedId((prev) => (prev && items.some((t) => t.id === prev) ? prev : items[0].id));
      } else {
        setSelectedId(null);
      }
    } catch (err) {
      console.error("Gagal memuat tugas mahasiswa:", err);
      setTugasList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTugas();
  }, []);

  const activeTask = useMemo(
    () => tugasList.find((t) => t.id === selectedId) || tugasList[0] || null,
    [tugasList, selectedId]
  );

  const activeTaskId = activeTask ? activeTask.id : null;
  const activeTaskStatus = activeTask ? activeTask.status : null;

  // Daftar semua lampiran panduan yang diunggah dosen (multi-file + Google Drive)
  const dosenAttachments = useMemo(() => {
    if (!activeTask) return [];
    if (Array.isArray(activeTask.lampiranList) && activeTask.lampiranList.length > 0) {
      return activeTask.lampiranList.filter((item) => item && item.nama);
    }
    if (activeTask.lampiran && activeTask.lampiran.nama) {
      return [activeTask.lampiran];
    }
    return [];
  }, [activeTask]);

  // Muat draf lokal saat memilih tugas yang belum dikumpulkan
  useEffect(() => {
    if (!activeTaskId) return;
    setFormError("");
    if (activeTaskStatus === "belum_dikumpulkan") {
      const savedDraft = localStorage.getItem(`nugasyuk_draft_${activeTaskId}`) || "";
      setSubmissionText(savedDraft);
      setSelectedFile(null);
      setSubmissionLink("");
      setRemoveOldAttachment(false);
      setLampiranMode("berkas");
    }
  }, [activeTaskId, activeTaskStatus]);

  // Simpan draf otomatis ke localStorage saat mengetik
  useEffect(() => {
    if (!activeTaskId) return;
    if (activeTaskStatus === "belum_dikumpulkan" || isReplacing) {
      const key = `nugasyuk_draft_${activeTaskId}`;
      if (htmlToPlainText(submissionText).trim()) {
        localStorage.setItem(key, submissionText);
      } else {
        localStorage.removeItem(key);
      }
    }
  }, [submissionText, activeTaskId, activeTaskStatus, isReplacing]);

  const isBeforeDeadline = activeTask
    ? new Date(activeTask.deadlineTimestamp).getTime() > Date.now()
    : false;

  const pengumpulanAktifList = useMemo(
    () =>
      tugasList.filter(
        (t) =>
          t.status === "dikumpulkan" &&
          new Date(t.deadlineTimestamp).getTime() > Date.now()
      ),
    [tugasList]
  );

  const mataKuliahOptions = useMemo(() => {
    const unique = Array.from(new Set(tugasList.map((t) => t.mataKuliah || t.mk)));
    return ["Semua mata kuliah", ...unique.filter(Boolean)];
  }, [tugasList]);

  const counts = useMemo(() => {
    return {
      semua: tugasList.length,
      belum_dikumpulkan: tugasList.filter((t) => t.status === "belum_dikumpulkan").length,
      dikumpulkan: tugasList.filter((t) => t.status === "dikumpulkan").length,
      sudah_dinilai: tugasList.filter((t) => t.status === "sudah_dinilai").length,
    };
  }, [tugasList]);

  const filteredTugas = useMemo(() => {
    return tugasList
      .filter((item) => {
        const matchTab = activeTab === "semua" || item.status === activeTab;
        const matchMk =
          selectedMk === "Semua mata kuliah" || (item.mataKuliah || item.mk) === selectedMk;
        const matchSearch =
          (item.judul || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
          (item.mataKuliah || item.mk || "").toLowerCase().includes(searchQuery.toLowerCase());
        return matchTab && matchMk && matchSearch;
      })
      .sort((a, b) => {
        const timeA = new Date(a.deadlineTimestamp).getTime();
        const timeB = new Date(b.deadlineTimestamp).getTime();
        return sortBy === "terdekat" ? timeA - timeB : timeB - timeA;
      });
  }, [tugasList, activeTab, selectedMk, searchQuery, sortBy]);

  const handleSelectTask = (id) => {
    setSelectedId(id);
    setSelectedFile(null);
    setSubmissionLink("");
    setRemoveOldAttachment(false);
    setIsReplacing(false);
    setFormError("");
  };

  const handleStartReplacing = (task) => {
    setSelectedId(task.id);
    setIsReplacing(true);
    setSelectedFile(null);
    setRemoveOldAttachment(false);
    setFormError("");
    const existingText =
      (task.submission && (task.submission.catatan || task.submission.teksJawaban)) || "";
    const draftText = localStorage.getItem(`nugasyuk_draft_${task.id}`);
    setSubmissionText(draftText !== null ? draftText : existingText);
    if (task.submission && task.submission.link) {
      setLampiranMode("tautan");
      setSubmissionLink(task.submission.link);
    } else {
      setLampiranMode("berkas");
      setSubmissionLink("");
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      setSelectedFile(file);
      setSubmissionLink("");
      setRemoveOldAttachment(false);
      setFormError("");
    }
  };

  // Evaluasi kesiapan tombol kirim berdasarkan aturan dosen (wajibTeks)
  const plainSubmissionText = useMemo(
    () => htmlToPlainText(submissionText).trim(),
    [submissionText]
  );
  const isTextTooLong = plainSubmissionText.length > MAX_SUBMISSION_CHARS;
  const hasExistingAttachment =
    isReplacing &&
    !removeOldAttachment &&
    Boolean(
      activeTask &&
        activeTask.submission &&
        (activeTask.submission.fileUrl || activeTask.submission.link)
    );
  const hasAnyAttachment =
    Boolean(selectedFile) || Boolean(submissionLink.trim()) || hasExistingAttachment;
  const hasText = plainSubmissionText.length > 0;

  const canSubmit = useMemo(() => {
    if (!activeTask || submitting || isTextTooLong) return false;
    if (activeTask.wajibTeks) {
      return hasText;
    }
    return hasAnyAttachment || hasText;
  }, [activeTask, submitting, isTextTooLong, hasText, hasAnyAttachment]);

  const handleUploadSubmit = async () => {
    if (!activeTask || !activeTask.id) return;
    setFormError("");

    if (isTextTooLong) {
      setFormError(`Teks pengumpulan maksimal ${MAX_SUBMISSION_CHARS.toLocaleString("id-ID")} karakter.`);
      return;
    }

    if (activeTask.wajibTeks && !hasText) {
      setFormError("Dosen mewajibkan pengisian teks / deskripsi untuk tugas ini.");
      return;
    }

    if (!hasAnyAttachment && !hasText) {
      setFormError("Lampirkan berkas, tautan, atau isi teks pengumpulan terlebih dahulu.");
      return;
    }

    if (submissionLink.trim()) {
      const normalized = normalizeUrl(submissionLink);
      if (!normalized) {
        setFormError("Format tautan tidak valid. Gunakan awalan https://...");
        return;
      }
    }

    try {
      setSubmitting(true);
      let payload;
      if (selectedFile) {
        payload = new FormData();
        payload.append("file", selectedFile);
        payload.append("catatan", hasText ? submissionText : "");
      } else {
        payload = {
          catatan: hasText ? submissionText : "",
          ...(submissionLink.trim() ? { link: normalizeUrl(submissionLink) } : {}),
          ...(removeOldAttachment ? { removeAttachment: true } : {}),
        };
      }

      await tugasService.submitAssignment(activeTask.id, payload);
      localStorage.removeItem(`nugasyuk_draft_${activeTask.id}`);
      await fetchTugas();

      const successLabel = selectedFile
        ? `Berkas "${selectedFile.name}" & pengumpulan berhasil dikirim!`
        : "Pengumpulan tugas berhasil dikirim!";

      setSelectedFile(null);
      setSubmissionLink("");
      setRemoveOldAttachment(false);
      setIsReplacing(false);
      setToastMsg(successLabel);
      setTimeout(() => setToastMsg(""), 3500);
    } catch (err) {
      setFormError((err && err.message) || "Gagal mengumpulkan tugas");
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusBadge = (status) => {
    if (status === "belum_dikumpulkan") {
      return (
        <span className="rounded-md bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
          Belum dikumpulkan
        </span>
      );
    }
    if (status === "dikumpulkan") {
      return (
        <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-600">
          Dikumpulkan
        </span>
      );
    }
    return (
      <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
        Sudah dinilai
      </span>
    );
  };

  const activeSubmission = activeTask ? activeTask.submission : null;
  const activePenilaian = activeTask ? activeTask.penilaian : null;
  const activeSubmittedText =
    (activeSubmission && (activeSubmission.catatan || activeSubmission.teksJawaban)) || "";
  const activeHasSubmittedAttachment = Boolean(
    activeSubmission &&
      (activeSubmission.fileUrl || activeSubmission.link || activeSubmission.fileName)
  );
  const activeSubmissionMeta =
    activeSubmission && activeSubmission.fileInfo
      ? activeSubmission.fileInfo.includes("Dikumpulkan")
        ? activeSubmission.fileInfo
        : `${activeSubmission.fileInfo} · Dikumpulkan ${activeSubmission.submittedAt || ""}`
      : `Dikumpulkan ${(activeSubmission && activeSubmission.submittedAt) || ""}`;

  return (
    <div className="space-y-5">
      {toastMsg && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[12px] font-semibold text-emerald-800 shadow-lg">
          <CheckCircle2 size={16} className="text-emerald-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div>
        <h1 className="text-[24px] font-bold tracking-tight text-slate-800 sm:text-[26px]">
          Tugas saya
        </h1>
        <p className="mt-1 text-[12px] text-slate-500 sm:text-[13px]">
          Pantau deadline, kumpulkan berkas atau jawaban teks, dan lihat hasil belajarmu.
        </p>
      </div>

      {/* Bar Pencarian, Filter Mata Kuliah, & Urutkan */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul tugas..."
            className="h-10 w-full rounded-xl border border-slate-200/90 bg-white pl-10 pr-4 text-[12px] text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative">
            <SlidersHorizontal
              size={14}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500"
            />
            <select
              value={selectedMk}
              onChange={(e) => setSelectedMk(e.target.value)}
              className="h-10 cursor-pointer appearance-none rounded-xl border border-slate-200/90 bg-white pl-9 pr-8 text-[12px] font-medium text-slate-700 outline-none transition hover:border-slate-300 focus:border-indigo-500"
            >
              {mataKuliahOptions.map((mk) => (
                <option key={mk} value={mk}>
                  {mk}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) => (prev === "terdekat" ? "terlama" : "terdekat"))
            }
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200/90 bg-white px-3.5 text-[12px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            <ArrowUpDown size={14} className="text-slate-500" />
            <span>
              {sortBy === "terdekat" ? "Deadline terdekat" : "Deadline terlama"}
            </span>
          </button>
        </div>
      </div>

      {/* Tabs Status Filter */}
      <div className="flex items-center gap-6 overflow-x-auto border-b border-slate-200/80 text-[12px]">
        {[
          { key: "semua", label: `Semua (${counts.semua})` },
          {
            key: "belum_dikumpulkan",
            label: `Belum dikumpulkan (${counts.belum_dikumpulkan})`,
          },
          { key: "dikumpulkan", label: `Dikumpulkan (${counts.dikumpulkan})` },
          {
            key: "sudah_dinilai",
            label: `Sudah dinilai (${counts.sudah_dinilai})`,
          },
        ].map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`whitespace-nowrap border-b-2 pb-3 font-semibold transition ${
                isActive
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white py-14 text-center text-[13px] text-slate-400">
          Memuat daftar tugas dari database...
        </div>
      ) : !activeTask ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-14 text-center text-[13px] text-slate-400">
          Belum ada tugas untuk kelas yang Anda ikuti.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* ================= KOLOM KIRI ================= */}
          <div className="space-y-5 lg:col-span-5 xl:col-span-4">
            {/* 1. Card Daftar Tugas */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <div className="mb-3.5 flex items-center justify-between">
                <h2 className="text-[14px] font-bold text-slate-800">
                  Daftar tugas
                </h2>
                <span className="text-[10px] font-medium text-slate-400">
                  {filteredTugas.length} tugas
                </span>
              </div>

              <div className="max-h-[340px] space-y-2.5 overflow-y-auto pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200">
                {filteredTugas.length === 0 ? (
                  <p className="py-8 text-center text-[12px] text-slate-400">
                    Tidak ada tugas yang sesuai filter.
                  </p>
                ) : (
                  filteredTugas.map((tugas) => {
                    const isSelected = tugas.id === activeTask.id;
                    return (
                      <button
                        key={tugas.id}
                        type="button"
                        onClick={() => handleSelectTask(tugas.id)}
                        className={`w-full rounded-xl border p-3.5 text-left transition ${
                          isSelected
                            ? "border-indigo-400 bg-indigo-50/40 ring-2 ring-indigo-500/10"
                            : "border-slate-100 bg-slate-50/60 hover:border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-slate-500">
                            {tugas.mataKuliah}
                          </span>
                          {renderStatusBadge(tugas.status)}
                        </div>
                        <h3 className="mt-1.5 text-[13px] font-bold text-slate-800">
                          {tugas.judul}
                        </h3>
                        <p className="mt-1 text-[10px] text-slate-400">
                          Deadline · {tugas.deadlineText}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* 2. Card Nilai & Feedback */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
              <h2 className="text-[14px] font-bold text-slate-800">
                Nilai &amp; feedback
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {activeTask.judul} · {activeTask.mataKuliah}
              </p>

              {activeTask.status === "sudah_dinilai" && activePenilaian ? (
                <div className="mt-3.5">
                  <div className="flex items-center gap-3.5">
                    <span className="text-[32px] font-bold leading-none text-indigo-600">
                      {activePenilaian.nilai}
                    </span>
                    <div>
                      <span className="inline-block rounded-md bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Sudah dinilai
                      </span>
                      <p className="mt-1 text-[10px] text-slate-400">
                        {activePenilaian.terbitAt}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3 text-[11px] italic leading-relaxed text-slate-600">
                    “{activePenilaian.feedback}”
                  </p>
                  <p className="mt-1.5 text-[10px] text-slate-400">
                    {activeTask.dosen}
                  </p>

                  {activeSubmission && activeHasSubmittedAttachment && (
                    <div className="mt-3.5 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          {activeSubmission.link ? <LinkIcon size={15} /> : <FileText size={15} />}
                        </div>
                        <div className="truncate">
                          <p className="truncate text-[11px] font-semibold text-slate-700">
                            {activeSubmission.fileName}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {activeSubmission.fileInfo}
                          </p>
                        </div>
                      </div>
                      {(activeSubmission.fileUrl || activeSubmission.link) && (
                        <a
                          href={resolveFileUrl(activeSubmission.fileUrl || activeSubmission.link)}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 shrink-0 text-[11px] font-semibold text-indigo-600 hover:underline"
                        >
                          Buka
                        </a>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-6 text-center">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                    <Clock size={16} />
                  </div>
                  <p className="mt-2.5 text-[12px] font-semibold text-slate-600">
                    {activeTask.status === "dikumpulkan"
                      ? "Menunggu penilaian dosen"
                      : "Belum ada nilai & feedback"}
                  </p>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                    {activeTask.status === "dikumpulkan"
                      ? "Tugasmu sudah terkumpul. Skor dan catatan evaluasi akan muncul di sini setelah diperiksa dosen."
                      : "Kumpulkan tugas terlebih dahulu untuk mendapatkan nilai dan evaluasi dari dosen."}
                  </p>
                </div>
              )}
            </div>

            {/* 3. Card Pengumpulan Aktif */}
            {pengumpulanAktifList.length > 0 && (
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[14px] font-bold text-slate-800">
                    Pengumpulan aktif
                  </h2>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
                    {pengumpulanAktifList.length} aktif
                  </span>
                </div>

                <div className="mt-3 max-h-[270px] space-y-4 overflow-y-auto pr-1 [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-slate-200">
                  {pengumpulanAktifList.map((task, idx) => {
                    const sub = task.submission;
                    const hasFileOrLink = Boolean(
                      sub && (sub.fileUrl || sub.link || sub.fileName)
                    );
                    return (
                      <div
                        key={task.id}
                        className={idx > 0 ? "border-t border-slate-100 pt-4" : ""}
                      >
                        <p className="text-[11px] font-semibold text-slate-700">
                          {task.judul}{" "}
                          <span className="font-normal text-slate-400">
                            · {task.mataKuliah}
                          </span>
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="inline-block rounded-md bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-600">
                            Dikumpulkan · {sub && sub.submittedAt}
                          </span>
                          <span className="inline-block rounded-md bg-amber-50 px-2 py-1 text-[10px] font-medium text-amber-700">
                            Batas revisi: {task.sisaWaktu}
                          </span>
                        </div>

                        {hasFileOrLink ? (
                          <div className="mt-2.5 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                                {sub && sub.link ? <LinkIcon size={15} /> : <FileText size={15} />}
                              </div>
                              <div className="truncate">
                                <p className="truncate text-[11px] font-semibold text-slate-700">
                                  {sub && sub.fileName}
                                </p>
                                <p className="text-[10px] text-slate-400">
                                  {sub && sub.fileInfo}
                                </p>
                              </div>
                            </div>
                            {sub && (sub.fileUrl || sub.link) && (
                              <a
                                href={resolveFileUrl(sub.fileUrl || sub.link)}
                                target="_blank"
                                rel="noreferrer"
                                download={!sub.link}
                                className="ml-2 shrink-0 text-[11px] font-semibold text-indigo-600 hover:underline"
                              >
                                {sub.link ? "Buka" : "Unduh"}
                              </a>
                            )}
                          </div>
                        ) : (
                          <div className="mt-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-[11px] text-slate-600 line-clamp-2">
                            {htmlToPlainText((sub && sub.catatan) || "")}
                          </div>
                        )}

                        <p className="mt-2.5 text-[10px] leading-relaxed text-slate-400">
                          Pengumpulan dapat direvisi sebelum {sub && sub.batasGanti}
                          . Belum dinilai oleh dosen.
                        </p>

                        <button
                          type="button"
                          onClick={() => handleStartReplacing(task)}
                          className="mt-2.5 flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600"
                        >
                          <RefreshCw size={13} />
                          <span>Revisi pengumpulan</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* ================= KOLOM KANAN ================= */}
          <div className="space-y-5 lg:col-span-7 xl:col-span-8">
            {/* 1. Card Detail Instruksi Tugas */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-600">
                  {activeTask.kodeMk} · {activeTask.mataKuliah}
                </span>
                <span className="rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                  {activeTask.sisaWaktu}
                </span>
              </div>

              <h2 className="mt-3.5 text-[22px] font-bold tracking-tight text-slate-800">
                {activeTask.judul}
              </h2>
              <p className="mt-1 text-[12px] text-slate-400">
                {activeTask.dosen} · {activeTask.kelas}
              </p>

              <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-amber-50/90 px-4 py-3 text-[12px] font-semibold text-amber-900">
                <Info size={16} className="shrink-0 text-amber-600" />
                <span>Deadline: {activeTask.deadlineFull}</span>
              </div>

              <div className="mt-5 space-y-3 text-[13px] leading-relaxed text-slate-600">
                {activeTask.deskripsi && (
                  <div
                    className="prose-sm max-w-none [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-indigo-600 [&_a]:underline"
                    dangerouslySetInnerHTML={{ __html: stripUnsafeHtml(activeTask.deskripsi) }}
                  />
                )}
                {Array.isArray(activeTask.instruksi) && activeTask.instruksi.length > 0 && (
                  <ol className="list-decimal space-y-1 pl-5">
                    {activeTask.instruksi.map((step, index) => (
                      <li key={index}>{step}</li>
                    ))}
                  </ol>
                )}
                {activeTask.catatanFormat && (
                  <p className="pt-1">{activeTask.catatanFormat}</p>
                )}
              </div>

              {/* Semua Lampiran Panduan Dosen */}
              {dosenAttachments.length > 0 && (
                <div className="mt-6 space-y-2.5">
                  {dosenAttachments.length > 1 && (
                    <p className="text-[11px] font-semibold text-slate-500">
                      Lampiran panduan ({dosenAttachments.length} berkas)
                    </p>
                  )}
                  {dosenAttachments.map((lamp, idx) => {
                    const isGdrive =
                      lamp.tipe === "GDRIVE" ||
                      (lamp.info && lamp.info.includes("Google Drive"));
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                            {isGdrive ? <LinkIcon size={18} /> : <FileText size={18} />}
                          </div>
                          <div className="truncate">
                            <p className="truncate text-[12px] font-semibold text-slate-800">
                              {lamp.nama}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {lamp.info || (isGdrive ? "Link Google Drive" : "Berkas Panduan")}
                            </p>
                          </div>
                        </div>

                        {lamp.url && (
                          <div className="ml-3 flex shrink-0 items-center gap-2 text-[11px] font-semibold text-indigo-600">
                            <a
                              href={resolveFileUrl(lamp.url)}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:underline"
                            >
                              Buka
                            </a>
                            {!isGdrive && (
                              <>
                                <span className="text-slate-300">·</span>
                                <a
                                  href={resolveFileUrl(lamp.url)}
                                  target="_blank"
                                  rel="noreferrer"
                                  download
                                  className="hover:underline"
                                >
                                  Unduh
                                </a>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. Card Pengumpulan Anda */}
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-bold text-slate-800">
                  Pengumpulan Anda
                </h3>
                <span
                  className={`text-[12px] font-semibold ${
                    activeTask.status === "sudah_dinilai"
                      ? "text-emerald-600"
                      : "text-indigo-600"
                  }`}
                >
                  {activeTask.status === "belum_dikumpulkan"
                    ? "Belum dikumpulkan"
                    : activeTask.status === "dikumpulkan"
                    ? "Sudah dikumpulkan"
                    : "Sudah dinilai"}
                </span>
              </div>

              {/* KONDISI A: Belum dikumpulkan ATAU sedang mode revisi (sebelum deadline) */}
              {(activeTask.status === "belum_dikumpulkan" ||
                (isReplacing && isBeforeDeadline)) && (
                <div className="mt-4 space-y-5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileChange}
                    className="hidden"
                  />

                  {/* Bagian 1: Lampiran Berkas atau Tautan */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[12px] font-semibold text-slate-700">
                        Lampiran berkas / tautan{" "}
                        <span className="font-normal text-slate-400">
                          ({activeTask.wajibTeks ? "opsional jika sudah mengisi teks" : "opsional jika mengisi teks"})
                        </span>
                      </label>

                      <div className="inline-flex rounded-lg border border-slate-200/80 bg-slate-50 p-0.5 text-[11px]">
                        <button
                          type="button"
                          onClick={() => {
                            setLampiranMode("berkas");
                            setSubmissionLink("");
                          }}
                          className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                            lampiranMode === "berkas"
                              ? "bg-white text-indigo-600 shadow-2xs"
                              : "text-slate-500 hover:text-slate-700"
                          }`}
                        >
                          Unggah Berkas
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLampiranMode("tautan");
                            setSelectedFile(null);
                          }}
                          className={`rounded-md px-2.5 py-1 font-semibold transition cursor-pointer ${
                            lampiranMode === "tautan"
                              ? "bg-white text-indigo-600 shadow-2xs"
                              : "text-slate-500 hover:text-slate-700"
                          }`}
                        >
                          Tautan / Link
                        </button>
                      </div>
                    </div>

                    {/* Info lampiran sebelumnya saat mode revisi */}
                    {hasExistingAttachment && !selectedFile && !submissionLink.trim() && (
                      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-[11px]">
                        <div className="flex min-w-0 items-center gap-2 text-slate-700">
                          <FileText size={14} className="shrink-0 text-indigo-600" />
                          <span className="truncate font-medium">
                            Lampiran saat ini: {activeSubmission && activeSubmission.fileName}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRemoveOldAttachment(true)}
                          className="ml-2 shrink-0 font-semibold text-rose-600 hover:underline cursor-pointer"
                        >
                          Hapus lampiran
                        </button>
                      </div>
                    )}

                    {lampiranMode === "berkas" ? (
                      !selectedFile ? (
                        <div
                          onClick={() => fileInputRef.current && fileInputRef.current.click()}
                          className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-6 text-center transition hover:border-indigo-400 hover:bg-indigo-50/20"
                        >
                          <UploadCloud size={24} className="text-indigo-500" />
                          <p className="mt-2 text-[12px] font-semibold text-indigo-600">
                            Klik untuk memilih berkas tugas
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {activeTask.formatAllowed} · {activeTask.maxSize}
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-600">
                              <FileText size={17} />
                            </div>
                            <div className="truncate">
                              <p className="truncate text-[12px] font-semibold text-slate-800">
                                {selectedFile.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Siap diunggah ·{" "}
                                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedFile(null)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-500"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      )
                    ) : (
                      <input
                        type="url"
                        value={submissionLink}
                        onChange={(e) => {
                          setSubmissionLink(e.target.value);
                          setFormError("");
                        }}
                        placeholder="https://drive.google.com/... atau https://github.com/..."
                        className="h-10 w-full rounded-xl border border-slate-200/90 bg-white px-3.5 text-[12px] text-slate-800 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10"
                      />
                    )}
                  </div>

                  {/* Bagian 2: Kolom Teks / Deskripsi Pengumpulan Detail */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[12px] font-semibold text-slate-700">
                        Teks / deskripsi pengumpulan{" "}
                        {activeTask.wajibTeks && <span className="text-rose-500">*</span>}
                      </label>
                      {activeTask.wajibTeks ? (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
                          Wajib diisi
                        </span>
                      ) : (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Opsional
                        </span>
                      )}
                    </div>

                    <DetailedTextEditor
                      value={submissionText}
                      required={Boolean(activeTask.wajibTeks)}
                      onChange={(html) => {
                        setSubmissionText(html);
                        if (formError) setFormError("");
                      }}
                      placeholder={
                        activeTask.wajibTeks
                          ? "Tuliskan jawaban, ringkasan hasil pengerjaan, atau penjelasan detail tugas Anda di sini (wajib diisi)..."
                          : "Tambahkan catatan pengerjaan, ringkasan, atau jawaban teks langsung di sini (opsional)..."
                      }
                    />
                  </div>

                  {formError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[11px] font-medium text-rose-700">
                      {formError}
                    </div>
                  )}

                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Anda dapat merevisi berkas maupun teks pengumpulan selama belum melewati batas deadline.
                  </p>

                  <div className="flex items-center gap-3">
                    {isReplacing && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsReplacing(false);
                          setSelectedFile(null);
                          setSubmissionLink("");
                          setRemoveOldAttachment(false);
                          setFormError("");
                        }}
                        className="h-11 rounded-xl border border-slate-200 px-4 text-[12px] font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Batal
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleUploadSubmit}
                      disabled={!canSubmit}
                      className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#4F46E5] text-[12px] font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Upload size={15} />
                      <span>
                        {submitting
                          ? "Mengirim pengumpulan..."
                          : isReplacing
                          ? "Simpan perubahan pengumpulan"
                          : "Kumpulkan tugas"}
                      </span>
                    </button>
                  </div>

                  <p className="text-center text-[10px] text-slate-400">
                    Nilai dan feedback akan muncul setelah diterbitkan dosen.
                  </p>
                </div>
              )}

              {/* KONDISI B: Sudah dikumpulkan */}
              {activeTask.status === "dikumpulkan" && !isReplacing && (
                <div className="mt-4 space-y-4">
                  {activeHasSubmittedAttachment && activeSubmission && (
                    <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                          {activeSubmission.link ? <LinkIcon size={18} /> : <FileText size={18} />}
                        </div>
                        <div className="truncate">
                          <p className="truncate text-[12px] font-semibold text-slate-800">
                            {activeSubmission.fileName}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {activeSubmissionMeta}
                          </p>
                        </div>
                      </div>
                      {(activeSubmission.fileUrl || activeSubmission.link) && (
                        <a
                          href={resolveFileUrl(activeSubmission.fileUrl || activeSubmission.link)}
                          target="_blank"
                          rel="noreferrer"
                          download={!activeSubmission.link}
                          className="ml-3 shrink-0 text-[11px] font-semibold text-indigo-600 hover:underline"
                        >
                          {activeSubmission.link ? "Buka" : "Unduh"}
                        </a>
                      )}
                    </div>
                  )}

                  {htmlToPlainText(activeSubmittedText).trim() && (
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-700">
                          Teks / deskripsi pengumpulan Anda
                        </span>
                        {!activeHasSubmittedAttachment && activeSubmission && (
                          <span className="text-slate-400">
                            Dikumpulkan {activeSubmission.submittedAt}
                          </span>
                        )}
                      </div>
                      <div
                        className="text-[12px] leading-relaxed text-slate-700 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-indigo-600 [&_a]:underline [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
                        dangerouslySetInnerHTML={{
                          __html: stripUnsafeHtml(activeSubmittedText),
                        }}
                      />
                    </div>
                  )}

                  {isBeforeDeadline ? (
                    <button
                      type="button"
                      onClick={() => handleStartReplacing(activeTask)}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-[12px] font-semibold text-slate-700 transition hover:border-indigo-300 hover:text-indigo-600 cursor-pointer"
                    >
                      <RefreshCw size={14} />
                      <span>Revisi berkas / teks pengumpulan</span>
                    </button>
                  ) : (
                    <p className="text-center text-[11px] text-slate-400">
                      Batas waktu pengumpulan telah berakhir. Pengumpulan terkunci dan
                      menunggu penilaian dosen.
                    </p>
                  )}
                </div>
              )}

              {/* KONDISI C: Sudah dinilai */}
              {activeTask.status === "sudah_dinilai" && (
                <div className="mt-4 space-y-4">
                  <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] font-semibold text-emerald-800">
                          Nilai Akhir Tugas
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-600">
                          “{activePenilaian && activePenilaian.feedback}”
                        </p>
                      </div>
                      <span className="text-[28px] font-bold text-indigo-600">
                        {activePenilaian && activePenilaian.nilai}
                      </span>
                    </div>
                  </div>

                  {activeHasSubmittedAttachment && activeSubmission && (
                    <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                          {activeSubmission.link ? <LinkIcon size={16} /> : <FileText size={16} />}
                        </div>
                        <div className="truncate">
                          <p className="truncate text-[12px] font-semibold text-slate-700">
                            {activeSubmission.fileName}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            {activeSubmission.fileInfo}
                          </p>
                        </div>
                      </div>
                      {(activeSubmission.fileUrl || activeSubmission.link) && (
                        <a
                          href={resolveFileUrl(activeSubmission.fileUrl || activeSubmission.link)}
                          target="_blank"
                          rel="noreferrer"
                          download={!activeSubmission.link}
                          className="ml-3 shrink-0 text-[11px] font-semibold text-indigo-600 hover:underline"
                        >
                          {activeSubmission.link ? "Buka" : "Unduh"}
                        </a>
                      )}
                    </div>
                  )}

                  {htmlToPlainText(activeSubmittedText).trim() && (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-700">
                        Teks / deskripsi yang Anda kumpulkan
                      </p>
                      <div
                        className="text-[12px] leading-relaxed text-slate-700 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_a]:text-indigo-600 [&_a]:underline [&_b]:font-bold [&_strong]:font-bold [&_i]:italic [&_em]:italic [&_u]:underline"
                        dangerouslySetInnerHTML={{
                          __html: stripUnsafeHtml(activeSubmittedText),
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}