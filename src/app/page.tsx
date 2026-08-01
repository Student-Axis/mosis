"use client";

import Link from "next/link";
import { Activity, ArrowRight, Check, Clock3, Target } from "lucide-react";
import { useMemo } from "react";
import { useApp } from "@/components/app-provider";
import { EmptyState } from "@/components/empty-state";
import { calculateAnalytics, formatDate } from "@/lib/analytics";

export default function DashboardPage() {
  const { records, goalScore } = useApp();
  const analytics = useMemo(() => calculateAnalytics(records), [records]);
  const latest = records[0] ?? null;
  const goalProgress = latest && goalScore ? Math.min(100, Math.round((latest.score / goalScore) * 100)) : null;

  return (
    <>
      <header className="page-heading"><span>OVERVIEW</span><h1>{records.length ? "최근 성과를 확인하세요" : "첫 시험을 기록해 보세요"}</h1><p>{records.length ? `${records.length}개 시험 기록 기준` : "입력한 실제 데이터만 분석합니다."}</p></header>
      <section className="metric-grid">
        <article className="metric-card primary-card"><div className="metric-label"><Check size={16} />최근 점수</div><strong>{latest?.score ?? "—"}<small>{latest ? "점" : ""}</small></strong><span>{latest?.title ?? "기록 없음"}</span></article>
        <article className="metric-card"><div className="metric-label"><Clock3 size={16} />풀이 시간</div><strong>{latest ? analytics.latestTimeRatio : "—"}<small>{latest ? "%" : ""}</small></strong><span>{latest ? `${latest.usedMinutes}/${latest.totalMinutes}분` : "기록 없음"}</span></article>
        <article className="metric-card"><div className="metric-label"><Activity size={16} />상관관계</div><strong>{analytics.correlation === null ? "—" : analytics.correlation.toFixed(2)}</strong><span>{records.length < 3 ? "3회 이상 필요" : "시간 대비 점수"}</span></article>
        <article className="metric-card"><div className="metric-label"><Target size={16} />목표 달성률</div><strong>{goalProgress ?? "—"}<small>{goalProgress === null ? "" : "%"}</small></strong><span>{goalScore ? `목표 ${goalScore}점` : "목표 없음"}</span></article>
      </section>

      <section className="content-card">
        <div className="section-heading"><div><span>TREND</span><h2>최근 점수 추이</h2></div><Link href="/analysis">상세 분석 <ArrowRight size={14} /></Link></div>
        {records.length ? <div className="trend-chart">{records.slice(0, 7).reverse().map((record) => <div className="trend-column" key={record.id}><span>{record.score}</span><i style={{ height: `${Math.max(8, record.score)}%` }} /><small>{formatDate(record.date)}</small></div>)}</div> : <EmptyState message="기록이 쌓이면 점수 추이가 표시됩니다" />}
        <p className="analysis-note">{analytics.consistencyLabel}</p>
      </section>

      <section className="quick-grid">
        <Link href="/records"><span>01</span><strong>시험 기록</strong><small>점수와 풀이 시간 입력</small><ArrowRight size={16} /></Link>
        <Link href="/analysis"><span>02</span><strong>상세 분석</strong><small>상관관계·분포·이상치</small><ArrowRight size={16} /></Link>
        <Link href="/goals"><span>03</span><strong>목표 관리</strong><small>목표 점수와 달성률</small><ArrowRight size={16} /></Link>
        <Link href="/feedback"><span>04</span><strong>AI 피드백</strong><small>실제 기록 기반 코칭</small><ArrowRight size={16} /></Link>
      </section>
    </>
  );
}
