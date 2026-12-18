"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Moon,
  Package,
  Warehouse,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";

const navigation = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/transfers", label: "Transfers", icon: ArrowLeftRight },
  { href: "/warehouses", label: "Warehouses", icon: Warehouse },
  { href: "/products", label: "Products", icon: Package },
  { href: "/movements", label: "Movement ledger", icon: ClipboardList },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    const preference = localStorage.getItem("stockflow-theme");
    const initialDark = preference === "dark";
    document.documentElement.dataset.theme = initialDark ? "dark" : "light";
  }, []);

  function toggleTheme() {
    const next = document.documentElement.dataset.theme !== "dark";
    document.documentElement.dataset.theme = next ? "dark" : "light";
    localStorage.setItem("stockflow-theme", next ? "dark" : "light");
  }

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <Link href="/" className="brand">
          <span className="brand-mark"><Boxes size={19} /></span>
          <span>stock<span>flow</span></span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navigation.map(({ href, label, icon: Icon }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link key={href} href={href} className={`nav-link${active ? " active" : ""}`}>
                <Icon size={18} strokeWidth={1.8} />
                <span>{label}</span>
                {href === "/transfers" && <span className="nav-indicator" />}
              </Link>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <div className="brand-mark"><Boxes size={15} /></div>
            <div><strong>Stock workspace</strong><span>Warehouse operations</span></div>
          </div>
          <button className="theme-toggle" onClick={toggleTheme} aria-label="Toggle color theme">
            <Moon size={17} />
            <span>Toggle appearance</span>
          </button>
          <div className="account-card">
            <div className="avatar">SF</div>
            <div><strong>StockFlow Admin</strong><span>Operations workspace</span></div>
          </div>
        </div>
      </aside>
      <div className="content-frame">
        <header className="topbar">
          <div className="breadcrumb"><span>Operations</span><span>/</span><strong>{navigation.find((item) => item.href === "/" ? pathname === "/" : pathname.startsWith(item.href))?.label ?? "Details"}</strong></div>
          <div className="topbar-right">
            <span className="topbar-status">Inventory operations</span>
            <span className="topbar-avatar">SF</span>
          </div>
        </header>
        <main className="main-content">{children}</main>
      </div>
    </div>
  );
}
