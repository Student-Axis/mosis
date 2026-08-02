"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardList, Plus } from "lucide-react";
import { useApp } from "@/components/app-provider";

const SUBJECTS = ["국어", "수학", "영어", "한국사", "통합사회", "통합과학", "사회탐구", "과학탐구", "제2외국어/한문", "기타"];
const SUBJECT_TIMES: Record<string, number> = { 국어: 80, 수학: 100, 영어: 70, 한국사: 30, 통합사회: 30, 통합과학: 30, 사회탐구: 30, 과학탐구: 30, "제2외국어/한문": 40, 기타: 50 };
const TIME_OPTIONS = [30, 40, 50, 70, 80, 100];
const INITIAL = { title: "", subject: "국어", gradingSystem: "5", grade: "", date: "", score: "", usedMinutes: "", totalMinutes: "80" };

export default function RecordsPage() {
  const { user, addExam } = useApp();
  const [form, setForm] = useState(INITIAL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(form.score);
    const usedMinutes = Number(form.usedMinutes);
    const totalMinutes = Number(form.totalMinutes);
    const gradingSystem = Number(form.gradingSystem) as 5 | 9;
    const grade = Number(form.grade);
    if (!user) return setError("먼저 Google 로그인이 필요합니다.");
    if (!form.title.trim() || !form.subject || !form.date || score < 0 || score > 100 || grade < 1 || grade > gradingSystem || usedMinutes <= 0 || totalMinutes <= 0 || usedMinutes > totalMinutes) return setError("입력값을 확인해 주세요.");
    setSaving(true);
    setError(null);
    try {
      await addExam({ title: form.title.trim(), subject: form.subject, gradingSystem, grade, date: form.date, score, usedMinutes, totalMinutes });
      setForm(INITIAL);
    } catch { setError("기록을 저장하지 못했습니다."); }
    finally { setSaving(false); }
  };

  return (
    <>
      <header className="page-heading"><span>RECORDS</span><h1>시험 기록</h1><p>분석할 점수와 풀이 시간을 직접 입력합니다.</p></header>
      <Link className="records-link" href="/records/list"><ClipboardList size={18} /><span><strong>저장된 기록 보기</strong><small>기존 시험 기록을 확인하거나 삭제합니다.</small></span><ChevronRight size={16} /></Link>
      <form className="content-card record-form" onSubmit={submit}>
        <div className="section-heading"><div><span>NEW RECORD</span><h2>새 시험 추가</h2></div><Plus size={19} /></div>
        <label>시험 이름<input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder="시험 이름 입력" required /></label>
        <label>과목<select value={form.subject} onChange={(e) => setForm((current) => ({ ...current, subject: e.target.value, totalMinutes: String(SUBJECT_TIMES[e.target.value]) }))}>{SUBJECTS.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select></label>
        <div className="form-grid grade-grid">
          <label>등급제<select value={form.gradingSystem} onChange={(e) => setForm((current) => ({ ...current, gradingSystem: e.target.value, grade: "" }))}><option value="5">5등급제</option><option value="9">9등급제</option></select></label>
          <label>받은 등급<select value={form.grade} onChange={(e) => update("grade", e.target.value)} required><option value="">선택</option>{Array.from({ length: Number(form.gradingSystem) }, (_, index) => index + 1).map((grade) => <option value={grade} key={grade}>{grade}등급</option>)}</select></label>
        </div>
        <label>응시일<input type="date" value={form.date} onChange={(e) => update("date", e.target.value)} required /></label>
        <div className="form-grid"><label>점수<input type="number" min="0" max="100" inputMode="decimal" value={form.score} onChange={(e) => update("score", e.target.value)} placeholder="0–100" required /></label><label>푼 시간<input type="number" min="1" max={form.totalMinutes} inputMode="numeric" value={form.usedMinutes} onChange={(e) => update("usedMinutes", e.target.value)} placeholder={`최대 ${form.totalMinutes}분`} required /></label><label>전체 시간{form.subject === "기타" ? <select value={form.totalMinutes} onChange={(e) => update("totalMinutes", e.target.value)}>{TIME_OPTIONS.map((minutes) => <option value={minutes} key={minutes}>{minutes}분</option>)}</select> : <div className="fixed-time">{form.totalMinutes}분<small>과목 기준</small></div>}</label></div>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={!user || saving}>{saving ? "저장 중" : "기록 저장"}</button>
      </form>
      <div className="page-symbol"><ClipboardList size={20} /> 기록은 Google 계정별로 분리 저장됩니다.</div>
    </>
  );
}
