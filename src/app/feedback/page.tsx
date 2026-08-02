"use client";

import Link from "next/link";
import { BrainCircuit, ClipboardList, ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";

export default function FeedbackPage() {
  const { records, aiFeedback, aiLoading, requestAiFeedback } = useApp();
  return (
    <>
      <header className="page-heading"><span>AI COACH</span><h1>인공지능 피드백</h1><p>저장된 시험 기록만 근거로 학습 방향을 제안합니다.</p></header>
      <section className="ai-hero">
        <div className="ai-orb"><BrainCircuit size={30} /></div>
        <span>MOSIS ANALYSIS</span><h2>{records.length ? `${records.length}개 기록 분석 준비 완료` : "분석할 기록이 없습니다"}</h2>
        <p>{records.length ? "외부 AI 호출 없이 점수, 시간, 변동성, 목표를 규칙별로 분석합니다." : "시험 기록을 먼저 추가해 주세요."}</p>
        <button onClick={requestAiFeedback} disabled={!records.length || aiLoading}><Sparkles size={16} />{aiLoading ? "분석 중" : "기록 분석"}</button>
      </section>
      {aiFeedback && <section className="content-card feedback-result"><div className="section-heading"><div><span>RESULT</span><h2>맞춤 피드백</h2></div><Sparkles size={18} /></div><p>{aiFeedback}</p></section>}
      {!records.length && <Link className="records-link" href="/records"><ClipboardList size={18} /><span><strong>시험 기록 추가</strong><small>분석에 필요한 점수와 시간을 입력하세요.</small></span></Link>}
      <section className="content-card privacy-card"><ShieldCheck size={20} /><div><strong>분석 방식 안내</strong><p>외부 AI로 데이터를 전송하지 않습니다. 계정에 저장된 기록을 브라우저에서 정해진 분석 규칙으로 계산합니다.</p></div></section>
    </>
  );
}
