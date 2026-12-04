import React from "react";
import { NavLink } from "react-router-dom";
import {
  BookOpen,
  LayoutGrid,
  ClipboardList,
  ListChecks,
  FolderOpen,
  CalendarCheck,
  Bell,
  User,
  HelpCircle,
  X,
} from "lucide-react";
import { useNotification } from "../context/NotificationContext";

export default function SidebarMahasiswa({
  isOpen = false,
  onClose = () => {},
}) {
  const { unreadCount } = useNotification();

  const mainMenus = [
    { name: "Dashboard", path: "/mahasiswa/dashboard", icon: LayoutGrid },
    { name: "Tugas", path: "/mahasiswa/tugas", icon: ClipboardList },
    { name: "Kuis", path: "/mahasiswa/kuis", icon: ListChecks },
    { name: "Materi", path: "/mahasiswa/materi", icon: FolderOpen },
    { name: "Absensi", path: "/mahasiswa/absensi", icon: CalendarCheck },
  ];

  const personalMenus = [
    {
      name: "Notifikasi",
      path: "/mahasiswa/notifikasi",
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : null,
    },
    { name: "Profil & keamanan", path: "/mahasiswa/profil", icon: User },
  ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[250px] flex-col border-r border-slate-200/80 bg-white transition-transform duration-300 ease-in-out lg:z-30 ${
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Brand Logo */}
        <div className="flex items-center justify-between px-6 pt-6 pb-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <BookOpen size={18} strokeWidth={2.2} />
            </span>
            <span className="text-[17px] font-bold tracking-tight text-slate-800">
              NugasYuk
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            aria-label="Tutup menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* Info Fakultas & Role */}
        <div className="mx-4 mb-5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
            FAKULTAS INFORMATIKA
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Universitas Cakrawala
          </p>
          <span className="mt-2.5 inline-block rounded-md bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-600">
            Ruang Mahasiswa
          </span>
        </div>

        {/* Navigasi Menu Utama */}
        <div className="flex-1 space-y-6 overflow-y-auto px-4">
          <div>
            <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              PERKULIAHAN
            </p>
            <nav className="space-y-1">
              {mainMenus.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.name}
                    to={item.path}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-[12px] font-medium transition ${
                        isActive
                          ? "bg-indigo-50/90 font-semibold text-indigo-600"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`
                    }
                  >
                    <Icon size={17} strokeWidth={2} />
                    <span>{item.name}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>

          {/* Navigasi Menu Personal */}
          <div>
            <p className="mb-2 px-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              PERSONAL
            </p>
            <nav className="space-y-1">
              {personalMenus.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.name}
                    to={item.path}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-lg px-3 py-2.5 text-[12px] font-medium transition ${
                        isActive
                          ? "bg-indigo-50/90 font-semibold text-indigo-600"
                          : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      }`
                    }
                  >
                    <div className="flex items-center gap-3">
                      <Icon size={17} strokeWidth={2} />
                      <span>{item.name}</span>
                    </div>
                    {item.badge !== null && item.badge !== undefined && (
                      <span className="flex h-5 min-w-[20px] items-center justify-center rounded-md bg-indigo-100 px-1.5 text-[10px] font-bold text-indigo-600">
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Footer Sidebar: Pusat Bantuan */}
        <div className="border-t border-slate-100 p-4">
          <NavLink
            to="/mahasiswa/bantuan"
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2 text-[11px] font-medium transition ${
                isActive
                  ? "bg-indigo-50/90 font-semibold text-indigo-600"
                  : "text-slate-500 hover:bg-slate-50 hover:text-indigo-600"
              }`
            }
          >
            <HelpCircle size={15} />
            <span>Pusat bantuan</span>
          </NavLink>
        </div>
      </aside>
    </>
  );
}