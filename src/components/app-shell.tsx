"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, BrainCircuit, ClipboardList, Home, LogOut, Target } from "lucide-react";
import { ReactNode, useEffect } from "react";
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
  const router = useRouter();
  const { user, loading, message, firebaseReady, logout, clearMessage } = useApp();
  const isPublicPage = pathname === "/login" || pathname === "/privacy";
  const requiresLogin = firebaseReady && !loading && !user && !isPublicPage;

  useEffect(() => {
    if (requiresLogin) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [pathname, requiresLogin, router]);

  if (pathname === "/login") return <>{children}{message && <div className="toast" role="status">{message}<button onClick={clearMessage}>×</button></div>}</>;

  if (firebaseReady && (loading || requiresLogin)) return <main className="auth-loading-screen"><span className="brand-mark">M</span><p>로그인 상태를 확인하고 있어요.</p></main>;

  return (
    <main className="app-shell">
      <header className="mobile-header">
        <Link className="brand-link" href="/"><span className="brand-mark">M</span><span><b>MOSIS</b><small>모의고사 분석</small></span></Link>
        {user ? (
          <button className="profile-button" onClick={logout} title="로그아웃">
            <span>{(user.displayName?.trim()[0] ?? "G").toUpperCase()}</span><LogOut size={14} />
          </button>
        ) : <Link className="header-login" href="/login">로그인</Link>}
      </header>

      <div className="page-content">
        {!firebaseReady && <div className="setup-banner"><strong>Firebase 연결 필요</strong><span>환경 변수를 설정해 주세요.</span></div>}
        {children}
        {pathname !== "/privacy" && <footer className="legal-footer"><Link href="/privacy">개인정보처리방침 · 계정 삭제</Link></footer>}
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
