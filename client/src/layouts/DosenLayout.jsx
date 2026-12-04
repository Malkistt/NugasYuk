import React, { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import SidebarDosen from "../components/SidebarDosen";
import NavbarDosen from "../components/NavbarDosen";
import { useAuth } from "../context/AuthContext";
import materiService from "../services/materiService";
import { calculateWeeklyPertemuan } from "../utils/dateHelper";

export default function DosenLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [pertemuanAktif, setPertemuanAktif] = useState(1);
  const [totalPertemuan, setTotalPertemuan] = useState(16);
  const [semesterText, setSemesterText] = useState("Ganjil 2026/2027");

  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    materiService
      .getCourses()
      .then((res) => {
        const courses = res?.data || [];
        if (courses.length > 0) {
          const primaryCourse = courses[0];
          const total = primaryCourse.pertemuanTotal || 16;
          const weekly = calculateWeeklyPertemuan(
            primaryCourse.tanggalMulai,
            total,
            primaryCourse.pertemuanAktif || 1
          );
          setTotalPertemuan(total);
          setPertemuanAktif(weekly);
          if (primaryCourse.semester) setSemesterText(primaryCourse.semester);
        }
      })
      .catch((err) => {
        console.error("Gagal memuat info pertemuan dosen:", err);
      });
  }, [user]);

  let activePage = "dashboard";
  if (location.pathname.includes("/absensi")) activePage = "absensi";
  else if (location.pathname.includes("/tugas")) activePage = "tugas";
  else if (location.pathname.includes("/kuis")) activePage = "kuis";
  else if (location.pathname.includes("/materi")) activePage = "materi";
  else if (location.pathname.includes("/notifikasi")) activePage = "notifikasi";
  else if (location.pathname.includes("/profil")) activePage = "profil";
  else if (location.pathname.includes("/bantuan")) activePage = "bantuan";

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-['Plus_Jakarta_Sans',sans-serif] text-slate-800 flex">
      <SidebarDosen
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        activePage={activePage}
        currentPertemuan={pertemuanAktif}
        totalPertemuan={totalPertemuan}
        semesterText={semesterText}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <NavbarDosen onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />

        <main className="flex-1 px-6 py-7 lg:px-8">
          <div className="mx-auto max-w-[1200px]">
            <Outlet />
          </div>
        </main>

        <footer className="border-t border-slate-200/70 bg-transparent px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>© {new Date().getFullYear()} NugasYuk • Universitas Cakrawala</span>
            <span>{semesterText}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
