"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Home, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";

function getDestination() {
  if (typeof window === "undefined") return "/";
  const next = new URLSearchParams(window.location.search).get("next");
  return next?.startsWith("/") && !next.startsWith("//") && next !== "/login" ? next : "/";
}

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, firebaseReady, login, loginAnonymously } = useApp();
  const [signingIn, setSigningIn] = useState<"google" | "anonymous" | null>(null);

  useEffect(() => {
    if (!loading && user) router.replace(getDestination());
  }, [loading, router, user]);

  const startLogin = async (method: "google" | "anonymous") => {
    setSigningIn(method);
    try {
      if (method === "google") await login();
      else await loginAnonymously();
    } finally {
      setSigningIn(null);
    }
  };

  return (
    <main className="auth-screen">
      <Link className="auth-brand" href="/"><Image src="/icon-192.png" width={38} height={38} alt="MOSIS" priority /><span>MOSIS</span></Link>
      <section className="auth-panel">
        <span className="auth-kicker">WELCOME TO MOSIS</span>
        <h1>로그인하고<br />분석을 이어가세요</h1>
        <p>시험 기록과 목표는 계정별로 안전하게 보관되며, 로그인 후 이전 화면으로 돌아갑니다.</p>
        {!firebaseReady && <div className="login-setup-warning"><strong>Firebase 연결이 필요합니다.</strong><small>환경 변수를 설정한 뒤 로그인할 수 있습니다.</small></div>}
        <div className="auth-actions">
          <button className="google-button" type="button" onClick={() => void startLogin("google")} disabled={!firebaseReady || loading || signingIn !== null}><b>G</b><span>{signingIn === "google" ? "Google 로그인 중…" : "Google로 로그인"}</span><ChevronRight size={17} /></button>
          <button className="anonymous-button" type="button" onClick={() => void startLogin("anonymous")} disabled={!firebaseReady || loading || signingIn !== null}><UserRound size={18} /><span><strong>{signingIn === "anonymous" ? "시작하는 중…" : "익명으로 시작하기"}</strong><small>계정 연결 없이 바로 사용</small></span><ChevronRight size={17} /></button>
        </div>
        <Link className="auth-privacy" href="/privacy"><ShieldCheck size={15} />개인정보처리방침 · 계정 삭제</Link>
      </section>
      <Link className="auth-home-link" href="/"><Home size={14} /> 홈으로 돌아가기</Link>
    </main>
  );
}
