import React, { useState, useEffect } from "react";
import { Outlet } from "react-router-dom";
import SidebarMahasiswa from "../components/SidebarMahasiswa";
import NavbarMahasiswa from "../components/NavbarMahasiswa";
import { useAuth } from "../context/AuthContext";
import materiService from "../services/materiService";
import { calculateWeeklyPertemuan } from "../utils/dateHelper";

export default function MahasiswaLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pertemuanAktif, setPertemuanAktif] = useState(1);
  const [totalPertemuan, setTotalPertemuan] = useState(16);
  const [semesterText, setSemesterText] = useState("Ganjil 2026/2027");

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
        console.error("Gagal memuat info pertemuan mahasiswa:", err);
      });
  }, [user]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-['Plus_Jakarta_Sans',sans-serif] text-slate-800">
      <SidebarMahasiswa
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        currentPertemuan={pertemuanAktif}
        totalPertemuan={totalPertemuan}
        semesterText={semesterText}
      />

      <div className="flex min-h-screen flex-col lg:pl-[250px]">
        <NavbarMahasiswa
          onOpenMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
        />

        <main className="flex-1 px-6 py-7 lg:px-8">
          <div className="mx-auto max-w-[1200px]">
            <Outlet />
          </div>
        </main>

        <footer className="mt-auto border-t border-slate-200/70 bg-transparent px-6 py-5 lg:px-8">
          <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-2 text-[11px] text-slate-400 sm:flex-row">
            <span>© {new Date().getFullYear()} NugasYuk • Universitas Cakrawala</span>
            <span>{semesterText}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
