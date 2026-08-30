"use client";

import { CSSProperties, FormEvent, useEffect, useState } from "react";
import { CheckCircle2, Flag, Target } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { getSubjectMaxScore, isScoreOnlySubject, SUBJECTS_BY_GRADING_SYSTEM } from "@/lib/subjects";

export default function GoalsPage() {
  const { user, records, goalScores, goalGrades, gradingSystem, saveGoal, saveGradingSystem } = useApp();
  const [subject, setSubject] = useState("국어");
  const [draft, setDraft] = useState("");
  const [draftGrade, setDraftGrade] = useState("");
  const [error, setError] = useState<string | null>(null);
  const availableSubjects = SUBJECTS_BY_GRADING_SYSTEM[gradingSystem];
  const maxScore = getSubjectMaxScore(subject);
  const scoreOnly = isScoreOnlySubject(subject);
  const goalScore = goalScores[subject] ?? null;
  const goalGrade = scoreOnly ? null : goalGrades[subject] ?? null;
  const latest = records.find((record) => record.subject === subject) ?? null;
  const progress = latest && goalScore ? Math.min(100, Math.round((latest.score / goalScore) * 100)) : null;

  useEffect(() => {
    if (isScoreOnlySubject(subject)) setDraftGrade("");
    if (Number(draftGrade) > gradingSystem) setDraftGrade("");
    if (!(availableSubjects as readonly string[]).includes(subject)) {
      setSubject(availableSubjects[0]);
      setDraft("");
      setDraftGrade("");
    }
  }, [availableSubjects, draftGrade, gradingSystem, subject]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(draft);
    const grade = Number(draftGrade);
    if (!user) return setError("먼저 Google 로그인이 필요합니다.");
    if (score < 1 || score > maxScore) return setError(`1~${maxScore} 사이 점수를 입력해 주세요.`);
    if (!scoreOnly && (grade < 1 || grade > gradingSystem)) return setError(`1~${gradingSystem}등급 사이에서 목표 등급을 선택해 주세요.`);
    await saveGoal(subject, score, scoreOnly ? undefined : { gradingSystem, grade });
    setDraft("");
    setDraftGrade("");
    setError(null);
  };

  return (
    <>
      <header className="page-heading"><span>GOALS</span><h1>목표 관리</h1><p>과목별 목표 점수와 등급을 정하고 달성률을 계산합니다.</p></header>
      <label className="goal-subject-picker">과목 선택<select value={subject} onChange={(event) => { setSubject(event.target.value); setDraft(""); setDraftGrade(""); }}>{availableSubjects.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
      <section className="goal-hero">
        <div className="goal-ring" style={{ "--progress": `${progress ?? 0}%` } as CSSProperties}><div><strong>{progress ?? "—"}</strong><small>{progress === null ? "달성률" : "% 달성"}</small></div></div>
        <div><span>{subject} 목표</span><h2>{goalScore ? `${goalGrade ? `${goalGrade.grade}등급(${goalGrade.gradingSystem}등급제) · ` : ""}${goalScore}점` : "목표 없음"}</h2><p>{latest ? `최근 ${latest.grade ? `${latest.grade}등급${latest.gradingSystem ? `(${latest.gradingSystem}등급제)` : ""} · ` : ""}${latest.score}점 · ${latest.title}` : `${subject} 시험 기록을 추가하면 달성률이 표시됩니다.`}</p></div>
      </section>
      <form className="content-card goal-form" onSubmit={submit}>
        <div className="section-heading"><div><span>SET TARGET</span><h2>목표 점수 설정</h2></div><Target size={20} /></div>
        <div className="input-cluster">
          <span>목표 성적</span>
          <label>등급제<select value={gradingSystem} onChange={(event) => void saveGradingSystem(Number(event.target.value) as 5 | 9)}><option value="5">5등급제</option><option value="9">9등급제</option></select></label>
          <div className={`form-grid ${scoreOnly ? "" : "paired-fields"}`}>{!scoreOnly && <label>목표 등급<select value={draftGrade} onChange={(event) => setDraftGrade(event.target.value)} required><option value="">선택</option>{Array.from({ length: gradingSystem }, (_, index) => index + 1).map((grade) => <option value={grade} key={grade}>{grade}등급</option>)}</select></label>}<label>목표 점수<input type="number" min="1" max={maxScore} inputMode="numeric" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={goalScore ? String(goalScore) : `1–${maxScore}`} required /></label></div>
        </div>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={!user}><Flag size={15} /> 목표 저장</button>
      </form>
      <section className="content-card goal-guide">
        <div><CheckCircle2 size={18} /><span><strong>과목별 기록 기준</strong><small>선택 과목의 최근 시험 점수와 등급을 목표와 비교합니다.</small></span></div>
        <div><CheckCircle2 size={18} /><span><strong>100% 상한</strong><small>목표를 넘으면 달성 완료로 표시합니다.</small></span></div>
      </section>
    </>
  );
}
