"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { useTheme } from "./theme-toggle";
import {
  LayoutDashboard,
  Key,
  BarChart3,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeft,
  BookOpen,
  Layers,
  Sparkles,
  Terminal,
  ChevronsUpDown,
  Sun,
  Moon,
} from "lucide-react";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  external?: boolean;
}

interface NavCategory {
  category: string;
  items: NavItem[];
}

const navCategories: NavCategory[] = [
  {
    category: "Developer Cloud",
    items: [
      {
        label: "Overview",
        href: "/dashboard",
        icon: <LayoutDashboard className="w-4 h-4" />,
      },
      {
        label: "Execution Console",
        href: "/dashboard/playground",
        icon: <Terminal className="w-4 h-4" />,
      },
      {
        label: "API Keys",
        href: "/dashboard/api-keys",
        icon: <Key className="w-4 h-4" />,
      },
      {
        label: "Usage Analytics",
        href: "/dashboard/usage",
        icon: <BarChart3 className="w-4 h-4" />,
      },
    ],
  },
  {
    category: "Management",
    items: [
      {
        label: "Settings",
        href: "/dashboard/settings",
        icon: <Settings className="w-4 h-4" />,
      },
    ],
  },
  {
    category: "Resources",
    items: [
      {
        label: "Documentation",
        href: "/docs",
        icon: <BookOpen className="w-4 h-4" />,
      },
      {
        label: "Packages",
        href: "/packages",
        icon: <Layers className="w-4 h-4" />,
      },
      {
        label: "Changelog",
        href: "/changelog",
        icon: <Sparkles className="w-4 h-4" />,
      },
    ],
  },
];

interface DashboardNavProps {
  user: {
    name: string;
    email: string;
    image?: string | null;
  };
}

export default function DashboardNav({ user }: DashboardNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const saved = localStorage.getItem("fidel-sidebar-collapsed");
    if (saved === "true") {
      setIsCollapsed(true);
    }
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const toggleCollapse = () => {
    const nextState = !isCollapsed;
    setIsCollapsed(nextState);
    localStorage.setItem("fidel-sidebar-collapsed", String(nextState));
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <aside
      className={`border-r border-black/[0.08] dark:border-white/[0.08] bg-[#fafaf9] dark:bg-[#080809] flex flex-col h-screen sticky top-0 shrink-0 font-sans transition-all duration-200 relative z-30 ${
        isCollapsed ? "w-14" : "w-60"
      }`}
    >
      {/* Top Brand Header */}
      <div
        className={`h-16 border-b border-black/[0.08] dark:border-white/[0.08] flex items-center shrink-0 ${
          isCollapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        {!isCollapsed && (
          <Link href="/" className="inline-flex items-baseline gap-2 group">
            <span className="font-loga text-xl font-light text-[#111110] dark:text-[#f4f4f5] select-none tracking-tight leading-none">
              ፊደል
            </span>
            <span className="text-[11px] font-mono tracking-wider text-[#666661] dark:text-[#8e8e93] group-hover:text-[#111110] dark:group-hover:text-[#f4f4f5] transition-colors uppercase">
              nlp
            </span>
          </Link>
        )}

        <button
          type="button"
          onClick={toggleCollapse}
          className="p-1.5 rounded text-[#9a9a94] dark:text-[#52525b] hover:text-[#111110] dark:hover:text-[#f4f4f5] transition-colors cursor-pointer shrink-0"
          title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? (
            <PanelLeft className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation Categories */}
      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        {navCategories.map((cat) => (
          <div key={cat.category} className="space-y-1.5">
            {!isCollapsed ? (
              <h3 className="px-2.5 text-[10px] font-mono tracking-[0.08em] text-[#9a9a94] dark:text-[#52525b] uppercase">
                {cat.category}
              </h3>
            ) : (
              <div className="border-b border-black/[0.06] dark:border-white/[0.06] mx-1.5 my-2" />
            )}

            <div className="space-y-0.5">
              {cat.items.map((item) => {
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    target={item.external ? "_blank" : undefined}
                    rel={item.external ? "noopener noreferrer" : undefined}
                    title={isCollapsed ? item.label : undefined}
                    className={`flex items-center rounded text-[13px] transition-colors ${
                      isCollapsed ? "justify-center p-2" : "gap-2.5 px-2.5 py-2"
                    } ${
                      isActive
                        ? "bg-black/[0.05] dark:bg-white/[0.06] text-[#111110] dark:text-[#f4f4f5] font-medium"
                        : "text-[#666661] dark:text-[#8e8e93] hover:text-[#111110] dark:hover:text-[#f4f4f5] hover:bg-black/[0.03] dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <span
                      className={
                        isActive
                          ? "text-[#111110] dark:text-[#f4f4f5]"
                          : "text-[#9a9a94] dark:text-[#52525b]"
                      }
                    >
                      {item.icon}
                    </span>
                    {!isCollapsed && (
                      <span className="flex-grow text-left leading-none truncate">
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom User Section */}
      <div
        ref={menuRef}
        className="border-t border-black/[0.08] dark:border-white/[0.08] p-2.5 mt-auto relative"
      >
        {menuOpen && (
          <div
            role="menu"
            className={`absolute rounded-md border border-black/[0.1] dark:border-white/[0.1] bg-[#fafaf9] dark:bg-[#0e0e10] shadow-lg shadow-black/[0.06] dark:shadow-black/40 py-1 z-50 ${
              isCollapsed ? "bottom-2.5 left-full ml-2 w-56" : "bottom-full left-2.5 right-2.5 mb-1.5"
            }`}
          >
            {isCollapsed && (
              <div className="px-3 py-2 border-b border-black/[0.08] dark:border-white/[0.08] mb-1">
                <p className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5] truncate leading-tight">
                  {user.name}
                </p>
                <p className="text-[11px] text-[#666661] dark:text-[#8e8e93] truncate leading-tight mt-0.5">
                  {user.email}
                </p>
              </div>
            )}

            <Link
              href="/dashboard/settings"
              role="menuitem"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs text-[#111110] dark:text-[#f4f4f5] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-[#9a9a94] dark:text-[#52525b]" />
              <span>Account settings</span>
            </Link>

            <button
              type="button"
              role="menuitem"
              onClick={toggleTheme}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#111110] dark:text-[#f4f4f5] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              {theme === "dark" ? (
                <Moon className="w-3.5 h-3.5 text-[#9a9a94] dark:text-[#52525b]" />
              ) : (
                <Sun className="w-3.5 h-3.5 text-[#9a9a94] dark:text-[#52525b]" />
              )}
              <span>Appearance</span>
              <span className="ml-auto text-[11px] font-mono text-[#9a9a94] dark:text-[#52525b]">
                {theme === "dark" ? "Dark" : "Light"}
              </span>
            </button>

            <div className="my-1 border-t border-black/[0.08] dark:border-white/[0.08]" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                handleSignOut();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#666661] dark:text-[#8e8e93] hover:text-red-500 dark:hover:text-red-400 hover:bg-black/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        )}

        {!isCollapsed ? (
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="w-full flex items-center gap-2.5 px-2 py-2 rounded-md text-left hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full border border-black/[0.09] dark:border-white/[0.1] bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-center text-[#111110] dark:text-[#f4f4f5] text-[11px] font-medium shrink-0 overflow-hidden">
              {user.image ? (
                <img src={user.image} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user.name?.charAt(0)?.toUpperCase() || "?"
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-[#111110] dark:text-[#f4f4f5] truncate leading-tight">
                {user.name}
              </p>
              <p className="text-[11px] text-[#666661] dark:text-[#8e8e93] truncate leading-tight mt-0.5">
                {user.email}
              </p>
            </div>
            <ChevronsUpDown className="w-3.5 h-3.5 text-[#9a9a94] dark:text-[#52525b] shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            title={`${user.name} (${user.email})`}
            aria-label="Account menu"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="w-8 h-8 mx-auto rounded-full border border-black/[0.09] dark:border-white/[0.1] bg-black/[0.03] dark:bg-white/[0.05] flex items-center justify-center text-[#111110] dark:text-[#f4f4f5] text-[11px] font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.09] transition-colors cursor-pointer overflow-hidden"
          >
            {user.image ? (
              <img src={user.image} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name?.charAt(0)?.toUpperCase() || "?"
            )}
          </button>
        )}
      </div>
    </aside>
  );
}
