"use client";

import { CSSProperties, FormEvent, useState } from "react";
import { CheckCircle2, Flag, Target } from "lucide-react";
import { useApp } from "@/components/app-provider";

const SUBJECTS = ["국어", "수학", "영어", "한국사", "통합사회", "통합과학", "사회탐구", "과학탐구", "제2외국어/한문", "기타"];

export default function GoalsPage() {
  const { user, records, goalScores, saveGoal } = useApp();
  const [subject, setSubject] = useState("국어");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const goalScore = goalScores[subject] ?? null;
  const latest = records.find((record) => record.subject === subject) ?? null;
  const progress = latest && goalScore ? Math.min(100, Math.round((latest.score / goalScore) * 100)) : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(draft);
    if (!user) return setError("먼저 Google 로그인이 필요합니다.");
    if (score < 1 || score > 100) return setError("1~100 사이 점수를 입력해 주세요.");
    await saveGoal(subject, score);
    setDraft("");
    setError(null);
  };

  return (
    <>
      <header className="page-heading"><span>GOALS</span><h1>목표 관리</h1><p>과목별 목표 점수를 정하고 달성률을 계산합니다.</p></header>
      <label className="goal-subject-picker">과목 선택<select value={subject} onChange={(event) => { setSubject(event.target.value); setDraft(""); }}>{SUBJECTS.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
      <section className="goal-hero">
        <div className="goal-ring" style={{ "--progress": `${progress ?? 0}%` } as CSSProperties}><div><strong>{progress ?? "—"}</strong><small>{progress === null ? "달성률" : "% 달성"}</small></div></div>
        <div><span>{subject} 목표</span><h2>{goalScore ? `${goalScore}점` : "목표 없음"}</h2><p>{latest ? `최근 ${latest.score}점 · ${latest.title}` : `${subject} 시험 기록을 추가하면 달성률이 표시됩니다.`}</p></div>
      </section>
      <form className="content-card goal-form" onSubmit={submit}>
        <div className="section-heading"><div><span>SET TARGET</span><h2>목표 점수 설정</h2></div><Target size={20} /></div>
        <label>{subject} 목표 점수<input type="number" min="1" max="100" inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={goalScore ? String(goalScore) : "1–100"} required /></label>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={!user}><Flag size={15} /> 목표 저장</button>
      </form>
      <section className="content-card goal-guide">
        <div><CheckCircle2 size={18} /><span><strong>과목별 기록 기준</strong><small>선택 과목의 최근 시험 점수를 목표와 비교합니다.</small></span></div>
        <div><CheckCircle2 size={18} /><span><strong>100% 상한</strong><small>목표를 넘으면 달성 완료로 표시합니다.</small></span></div>
      </section>
    </>
  );
}
