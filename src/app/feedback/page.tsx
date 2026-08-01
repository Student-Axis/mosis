"use client";

import Link from "next/link";
import { BrainCircuit, ClipboardList, ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";

export default function FeedbackPage() {
  const { records, aiFeedback, aiLoading, firebaseReady, requestAiFeedback } = useApp();
  return (
    <>
      <header className="page-heading"><span>AI COACH</span><h1>인공지능 피드백</h1><p>저장된 시험 기록만 근거로 학습 방향을 제안합니다.</p></header>
      <section className="ai-hero">
        <div className="ai-orb"><BrainCircuit size={30} /></div>
        <span>MOSIS AI</span><h2>{records.length ? `${records.length}개 기록 분석 준비 완료` : "분석할 기록이 없습니다"}</h2>
        <p>{records.length ? "점수와 풀이 시간 변화에서 반복되는 패턴을 찾습니다." : "시험 기록을 먼저 추가해 주세요. 기록이 없으면 AI를 호출하지 않습니다."}</p>
        <button onClick={requestAiFeedback} disabled={!records.length || aiLoading || !firebaseReady}><Sparkles size={16} />{aiLoading ? "분석 중" : "피드백 생성"}</button>
      </section>
      {aiFeedback && <section className="content-card feedback-result"><div className="section-heading"><div><span>RESULT</span><h2>맞춤 피드백</h2></div><Sparkles size={18} /></div><p>{aiFeedback}</p></section>}
      {!records.length && <Link className="records-link" href="/records"><ClipboardList size={18} /><span><strong>시험 기록 추가</strong><small>분석에 필요한 점수와 시간을 입력하세요.</small></span></Link>}
      <section className="content-card privacy-card"><ShieldCheck size={20} /><div><strong>데이터 사용 안내</strong><p>최근 기록만 피드백 생성에 사용합니다. 더미 데이터나 다른 사용자 기록을 섞지 않습니다.</p></div></section>
    </>
  );
}
