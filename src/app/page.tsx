"use client";

import Link from "next/link";
import { ArrowRight, ClipboardList, ClipboardPlus, Target } from "lucide-react";
import { useApp } from "@/components/app-provider";

export default function DashboardPage() {
  const { user, records, goalScore } = useApp();
  const latest = records[0] ?? null;
  const timeRatio = latest ? Math.round((latest.usedMinutes / latest.totalMinutes) * 100) : null;
  const firstName = user?.displayName?.trim().split(" ")[0];

  return (
    <>
      <header className="home-heading">
        <span>MY STUDY</span>
        <h1>{firstName ? `${firstName}님,` : "오늘도"}<br />차분하게 시작해요.</h1>
      </header>

      {latest ? (
        <section className="home-focus-card">
          <div className="home-focus-top"><span>최근 시험</span><small>{latest.date}</small></div>
          <h2>{latest.title}</h2>
          <div className="home-score">
            <strong>{latest.score}<small>점</small></strong>
            <span><b>{timeRatio}%</b><small>시간 사용</small></span>
          </div>
          <Link href="/analysis">자세히 분석하기 <ArrowRight size={16} /></Link>
        </section>
      ) : (
        <section className="home-empty-card">
          <div><ClipboardPlus size={24} /></div>
          <h2>아직 시험 기록이 없어요</h2>
          <p>첫 기록을 입력하면 분석이 시작됩니다.</p>
          <Link href="/records">첫 시험 기록하기 <ArrowRight size={16} /></Link>
        </section>
      )}

      <section className="home-shortcuts">
        <Link href="/records"><ClipboardPlus size={18} /><span><strong>시험 기록</strong><small>새 결과 입력하기</small></span><ArrowRight size={15} /></Link>
        <Link href="/records/list"><ClipboardList size={18} /><span><strong>저장된 기록</strong><small>{records.length ? `${records.length}개 기록 보기` : "기록 목록 확인하기"}</small></span><ArrowRight size={15} /></Link>
        <Link href="/goals"><Target size={18} /><span><strong>나의 목표</strong><small>{goalScore ? `${goalScore}점 목표` : "목표 설정하기"}</small></span><ArrowRight size={15} /></Link>
      </section>
    </>
  );
}
