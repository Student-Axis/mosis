"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, ClipboardList, Plus } from "lucide-react";
import { useApp } from "@/components/app-provider";

const SUBJECTS = ["국어", "수학", "영어", "한국사", "통합사회", "통합과학", "사회탐구", "과학탐구", "제2외국어/한문", "기타"];
const SUBJECT_TIMES: Record<string, number> = { 국어: 80, 수학: 100, 영어: 70, 한국사: 30, 통합사회: 30, 통합과학: 30, 사회탐구: 30, 과학탐구: 30, "제2외국어/한문": 40, 기타: 50 };
const TIME_OPTIONS = [30, 40, 50, 70, 80, 100];
const SUBJECT_SESSION_KEY = "mosis:selected-subject";
const INITIAL = { title: "", subject: "국어", gradingSystem: "5", grade: "", date: "", score: "", usedMinutes: "80", totalMinutes: "80" };
const today = () => new Date().toLocaleDateString("en-CA");

export default function RecordsPage() {
  const { user, addExam, gradingSystem, saveGradingSystem } = useApp();
  const [form, setForm] = useState(INITIAL);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const savedSubject = sessionStorage.getItem(SUBJECT_SESSION_KEY);
    const subject = savedSubject && SUBJECTS.includes(savedSubject) ? savedSubject : "국어";
    const minutes = String(SUBJECT_TIMES[subject]);
    setForm((current) => ({ ...current, subject, usedMinutes: minutes, totalMinutes: minutes, date: today() }));
  }, []);

  useEffect(() => {
    setForm((current) => ({ ...current, gradingSystem: String(gradingSystem) }));
  }, [gradingSystem]);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(form.score);
    const usedMinutes = Number(form.usedMinutes);
    const totalMinutes = Number(form.totalMinutes);
    const gradingSystem = Number(form.gradingSystem) as 5 | 9;
    const grade = Number(form.grade);
    if (!user) return setError("먼저 Google 로그인이 필요합니다.");
    if (!form.subject || score < 0 || score > 100 || grade < 1 || grade > gradingSystem || usedMinutes <= 0 || totalMinutes <= 0 || usedMinutes > totalMinutes) return setError("입력값을 확인해 주세요.");
    setSaving(true);
    setError(null);
    try {
      await addExam({ title: form.title.trim() || `${form.subject} 모의고사`, subject: form.subject, gradingSystem, grade, date: form.date || today(), score, usedMinutes, totalMinutes });
      setForm({ ...INITIAL, subject: form.subject, gradingSystem: String(gradingSystem), usedMinutes: form.totalMinutes, totalMinutes: form.totalMinutes, date: today() });
    } catch { setError("기록을 저장하지 못했습니다."); }
    finally { setSaving(false); }
  };

  return (
    <>
      <header className="page-heading"><span>SIMPLE INPUT</span><h1>간단히 기록하기</h1><p>핵심 결과만 입력하면 MOSIS가 나머지를 분석합니다.</p></header>
      <Link className="records-link" href="/records/list"><ClipboardList size={18} /><span><strong>저장된 기록 보기</strong><small>기존 시험 기록을 확인하거나 삭제합니다.</small></span><ChevronRight size={16} /></Link>
      <form className="content-card record-form" onSubmit={submit}>
        <div className="section-heading"><div><span>QUICK RECORD</span><h2>시험 결과 입력</h2></div><Plus size={19} /></div>
        <label>과목<select value={form.subject} onChange={(e) => { const subject = e.target.value; const minutes = String(SUBJECT_TIMES[subject]); sessionStorage.setItem(SUBJECT_SESSION_KEY, subject); setForm((current) => ({ ...current, subject, usedMinutes: minutes, totalMinutes: minutes })); }}>{SUBJECTS.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select></label>
        <div className="input-cluster">
          <span>성적</span>
          <label>등급제<select value={form.gradingSystem} onChange={(e) => { const system = Number(e.target.value) as 5 | 9; setForm((current) => ({ ...current, gradingSystem: e.target.value, grade: "" })); void saveGradingSystem(system); }}><option value="5">5등급제</option><option value="9">9등급제</option></select></label>
          <div className="form-grid paired-fields"><label>받은 등급<select value={form.grade} onChange={(e) => update("grade", e.target.value)} required><option value="">선택</option>{Array.from({ length: Number(form.gradingSystem) }, (_, index) => index + 1).map((grade) => <option value={grade} key={grade}>{grade}등급</option>)}</select></label><label>점수<input type="number" min="0" max="100" inputMode="decimal" value={form.score} onChange={(e) => update("score", e.target.value)} placeholder="0–100" required /></label></div>
        </div>
        <div className="input-cluster">
          <span>풀이 시간</span>
          <div className="form-grid paired-fields"><label>푼 시간<input type="number" min="1" max={form.totalMinutes} inputMode="numeric" value={form.usedMinutes} onChange={(e) => update("usedMinutes", e.target.value)} placeholder={`최대 ${form.totalMinutes}분`} required /></label><label>전체 시간{form.subject === "기타" ? <select value={form.totalMinutes} onChange={(e) => setForm((current) => ({ ...current, usedMinutes: e.target.value, totalMinutes: e.target.value }))}>{TIME_OPTIONS.map((minutes) => <option value={minutes} key={minutes}>{minutes}분</option>)}</select> : <div className="fixed-time">{form.totalMinutes}분<small>과목 기준</small></div>}</label></div>
        </div>
        <details className="optional-fields"><summary>시험 이름·날짜 직접 설정</summary><label>시험 이름<input value={form.title} onChange={(e) => update("title", e.target.value)} placeholder={`${form.subject} 모의고사로 자동 저장`} /></label><label>응시일<input type="date" value={form.date} onChange={(e) => update("date", e.target.value)} /></label></details>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={!user || saving}>{saving ? "저장 중" : "저장하고 분석 시작"}</button>
      </form>
      <div className="page-symbol"><ClipboardList size={20} /> 기록은 Google 계정별로 분리 저장됩니다.</div>
    </>
  );
}
