import React from "react";
import { useNavigate } from "react-router-dom";
import {
  LayoutGrid,
  FileText,
  CheckSquare,
  FolderOpen,
  UserCheck,
  Bell,
  ShieldCheck,
  HelpCircle,
  GraduationCap,
  X,
} from "lucide-react";
import { useNotification } from "../context/NotificationContext";

const SidebarDosen = ({
  activePage = "dashboard",
  isOpen = false,
  onClose = () => {},
}) => {
  const navigate = useNavigate();
  const { unreadCount } = useNotification();

  const mainNav = [
    { id: "dashboard", label: "Dashboard", icon: LayoutGrid, path: "/dashboarddosen" },
    { id: "tugas", label: "Tugas", icon: FileText, path: "/tugas" },
    { id: "kuis", label: "Kuis", icon: CheckSquare, path: "/kuis" },
    { id: "materi", label: "Materi", icon: FolderOpen, path: "/materi" },
    { id: "absensi", label: "Absensi", icon: UserCheck, path: "/absensi" },
  ];

  const personalNav = [
    {
      id: "notifikasi",
      label: "Notifikasi",
      icon: Bell,
      badge: unreadCount > 0 ? unreadCount : null,
      path: "/dosen/notifikasi",
    },
    { id: "profil", label: "Profil & keamanan", icon: ShieldCheck, path: "/dosen/profil" },
  ];

  const handleNavigation = (item) => {
    if (item.path) {
      navigate(item.path);
    }
    if (onClose) onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/30 z-40 backdrop-blur-xs transition-opacity"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`
          fixed lg:sticky top-0 left-0 z-50
          w-64 h-screen bg-white border-r border-gray-100/90
          flex flex-col justify-between p-5
          transition-transform duration-300 ease-in-out shrink-0
          ${isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        <div className="space-y-6 overflow-y-auto pr-1">
          <div className="flex items-center justify-between">
            <div
              onClick={() => navigate("/dashboarddosen")}
              className="flex items-center gap-2.5 cursor-pointer group"
            >
              <div className="w-8 h-8 rounded-lg bg-[#4F46E5] flex items-center justify-center text-white shadow-xs group-hover:bg-[#4338CA] transition-colors">
                <GraduationCap className="w-4.5 h-4.5" />
              </div>
              <span className="text-[19px] font-bold tracking-tight text-gray-900">NugasYuk</span>
            </div>
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
              aria-label="Tutup menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-[#f8f9fa] border border-gray-100 rounded-xl p-3.5">
            <p className="text-[10px] font-bold text-gray-900 tracking-wider uppercase">
              FAKULTAS INFORMATIKA
            </p>
            <p className="text-[11px] text-gray-400 mt-0.5">Universitas Cakrawala</p>
            <span className="inline-block mt-2.5 px-2.5 py-1 text-[11px] font-medium text-[#4F46E5] bg-[#EEF2FF] rounded-md">
              Ruang Dosen
            </span>
          </div>

          <div>
            <p className="px-3 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
              PERKULIAHAN
            </p>
            <nav className="space-y-1">
              {mainNav.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigation(item)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#EEF2FF] text-[#4F46E5] font-semibold"
                        : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${isActive ? "text-[#4F46E5]" : "text-gray-400"}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div>
            <p className="px-3 text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">
              PERSONAL
            </p>
            <nav className="space-y-1">
              {personalNav.map((item) => {
                const Icon = item.icon;
                const isActive = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigation(item)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                      isActive
                        ? "bg-[#EEF2FF] text-[#4F46E5] font-semibold"
                        : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="w-4 h-4 text-gray-400" />
                      <span>{item.label}</span>
                    </div>
                    {item.badge !== null && item.badge !== undefined && (
                      <span className="bg-[#EEF2FF] text-[#4F46E5] text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Footer Sidebar */}
        <div className="pt-4 border-t border-gray-100/80">
          <button
            type="button"
            onClick={() => {
              navigate("/dosen/bantuan");
              if (onClose) onClose();
            }}
            className="w-full flex items-center gap-2.5 text-xs text-gray-500 hover:text-gray-800 px-1 py-1 transition-colors cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-gray-400" />
            <span>Pusat bantuan</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default SidebarDosen;