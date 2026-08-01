"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BrainCircuit, ClipboardList, Home, LogOut, Target } from "lucide-react";
import { ReactNode } from "react";
import { useApp } from "./app-provider";

const navItems = [
  { href: "/", label: "홈", icon: Home },
  { href: "/records", label: "기록", icon: ClipboardList },
  { href: "/analysis", label: "분석", icon: BarChart3 },
  { href: "/goals", label: "목표", icon: Target },
  { href: "/feedback", label: "AI", icon: BrainCircuit },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, loading, message, firebaseReady, login, logout, clearMessage } = useApp();

  return (
    <main className="app-shell">
      <header className="mobile-header">
        <Link className="brand-link" href="/"><span className="brand-mark">M</span><span><b>MOSIS</b><small>모의고사 분석</small></span></Link>
        {user ? (
          <button className="profile-button" onClick={logout} title="로그아웃">
            <span>{(user.displayName?.trim()[0] ?? "G").toUpperCase()}</span><LogOut size={14} />
          </button>
        ) : <button className="header-login" onClick={login} disabled={!firebaseReady || loading}>Google 로그인</button>}
      </header>

      <div className="page-content">
        {!firebaseReady && <div className="setup-banner"><strong>Firebase 연결 필요</strong><span>환경 변수를 설정해 주세요.</span></div>}
        {firebaseReady && !loading && !user && (
          <section className="login-card">
            <div className="google-mark">G</div><div><span>PRIVATE ANALYTICS</span><h2>Google 계정으로 시작하세요</h2></div>
            <p>시험 기록은 로그인한 사용자 계정 아래에 안전하게 분리 저장됩니다.</p>
            <button onClick={login}><span>G</span> Google로 계속하기</button>
          </section>
        )}
        {children}
      </div>

      <nav className="bottom-nav" aria-label="주요 메뉴">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link className={pathname === href ? "active" : ""} href={href} key={href}><Icon size={19} /><span>{label}</span></Link>
        ))}
      </nav>

      {message && <div className="toast" role="status">{message}<button onClick={clearMessage}>×</button></div>}
    </main>
  );
}
