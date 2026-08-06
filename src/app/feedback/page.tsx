"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BrainCircuit, ClipboardList, ShieldCheck, Sparkles } from "lucide-react";
import { useApp } from "@/components/app-provider";

export default function FeedbackPage() {
  const { records, aiFeedback, aiLoading, requestAiFeedback } = useApp();
  const [selectedSubject, setSelectedSubject] = useState("전체");
  const [analyzedSubject, setAnalyzedSubject] = useState<string | null>(null);
  const subjects = useMemo(
    () => Array.from(new Set(records.map((record) => record.subject ?? "미분류"))),
    [records],
  );
  const selectedRecordCount = selectedSubject === "전체"
    ? records.length
    : records.filter((record) => (record.subject ?? "미분류") === selectedSubject).length;

  const analyze = async () => {
    await requestAiFeedback(selectedSubject);
    setAnalyzedSubject(selectedSubject);
  };

  return (
    <>
      <header className="page-heading">
        <span>AI COACH</span>
        <h1>인공지능 피드백</h1>
        <p>과목을 선택하면 해당 과목의 시험 기록만 모아 학습 방향을 제안합니다.</p>
      </header>

      {!!records.length && (
        <section className="ai-subject-picker" aria-label="인공지능 분석 과목 선택">
          <label htmlFor="ai-subject">분석할 과목</label>
          <select
            id="ai-subject"
            value={selectedSubject}
            onChange={(event) => setSelectedSubject(event.target.value)}
          >
            <option value="전체">전체 과목</option>
            {subjects.map((subject) => <option key={subject} value={subject}>{subject}</option>)}
          </select>
          <small>{selectedSubject === "전체" ? `${subjects.length}개 과목` : selectedSubject} · {selectedRecordCount}개 기록</small>
        </section>
      )}

      <section className="ai-hero">
        <div className="ai-orb"><BrainCircuit size={30} /></div>
        <span>MOSIS ANALYSIS</span>
        <h2>{selectedRecordCount ? `${selectedSubject === "전체" ? "전체 과목" : selectedSubject} 기록 분석 준비 완료` : "분석할 기록이 없습니다"}</h2>
        <p>{selectedRecordCount ? "점수, 시간, 변동성, 목표를 선택한 과목 기준으로 분석합니다." : "해당 과목의 시험 기록을 먼저 추가해 주세요."}</p>
        <button onClick={analyze} disabled={!selectedRecordCount || aiLoading}>
          <Sparkles size={17} />{aiLoading ? "분석 중" : `${selectedSubject === "전체" ? "전체" : selectedSubject} 분석`}
        </button>
      </section>

      {aiFeedback && analyzedSubject === selectedSubject && (
        <section className="content-card feedback-result">
          <div className="section-heading"><div><span>RESULT</span><h2>{selectedSubject === "전체" ? "전체 과목" : selectedSubject} 맞춤 피드백</h2></div><Sparkles size={20} /></div>
          <p>{aiFeedback}</p>
        </section>
      )}

      {!records.length && <Link className="records-link" href="/records"><ClipboardList size={20} /><span><strong>시험 기록 추가</strong><small>분석에 필요한 점수와 시간을 입력하세요.</small></span></Link>}
      <section className="content-card privacy-card"><ShieldCheck size={22} /><div><strong>분석 방식 안내</strong><p>외부 AI로 데이터를 전송하지 않습니다. 계정에 저장된 기록을 브라우저에서 정해진 분석 규칙으로 계산합니다.</p></div></section>
    </>
  );
}
