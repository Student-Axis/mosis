"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { BarChart3, BrainCircuit, ChevronRight, ClipboardList, Home, LogOut, ShieldCheck, Target, UserRound } from "lucide-react";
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
  const { user, loading, message, firebaseReady, login, loginAnonymously, logout, clearMessage } = useApp();

  if (firebaseReady && !loading && !user) {
    return (
      <main className="auth-screen">
        <div className="auth-brand"><Image src="/icon-192.png" width={38} height={38} alt="" priority /><span>MOSIS</span></div>
        <section className="auth-panel">
          <span className="auth-kicker">MOCK EXAM ANALYTICS</span>
          <h1>기록할수록<br />성적이 선명해져요</h1>
          <p>점수와 풀이 시간을 실제 기록으로 분석하고 다음 목표를 설계하세요.</p>
          <div className="auth-actions">
            <button className="google-button" onClick={login}><b>G</b><span>Google로 로그인</span><ChevronRight size={17} /></button>
            <button className="anonymous-button" onClick={loginAnonymously}><UserRound size={18} /><span><strong>익명으로 시작하기</strong><small>계정 없이 이 기기에서 바로 시작</small></span><ChevronRight size={17} /></button>
          </div>
          <div className="auth-privacy"><ShieldCheck size={15} />내 기록은 다른 사용자와 공유되지 않습니다.</div>
        </section>
        {message && <div className="toast" role="status">{message}<button onClick={clearMessage}>×</button></div>}
      </main>
    );
  }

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
        {children}
      </div>

      <nav className="bottom-nav" aria-label="주요 메뉴">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link className={pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)) ? "active" : ""} href={href} key={href}><Icon size={19} /><span>{label}</span></Link>
        ))}
      </nav>

      {message && <div className="toast" role="status">{message}<button onClick={clearMessage}>×</button></div>}
    </main>
  );
}
