"use client";

import { FormEvent, useEffect, useState } from "react";
import { FirebaseError } from "firebase/app";
import Link from "next/link";
import { ChevronRight, ClipboardList, Plus } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { WRONG_REASONS, type WrongReasonCounts } from "@/lib/analytics";
import { getKoreanSetCategories, getSubjectMaxScore, isScoreOnlySubject, KOREAN_READING_MAX_SCORES, KOREAN_READING_SET_SUBJECT, KOREAN_SET_SUBJECTS, SUBJECTS_BY_GRADING_SYSTEM, SUBJECT_TIMES } from "@/lib/subjects";

const TIME_OPTIONS = [30, 40, 50, 70, 80, 100];
const SUBJECT_SESSION_KEY = "mosis:selected-subject";
const INITIAL = { title: "", subject: "국어", category: "", maxScore: "", resultType: "grade", gradingSystem: "5", grade: "", rank: "", date: "", score: "", guessedScore: "", usedMinutes: "80", totalMinutes: "80" };
const today = () => new Date().toLocaleDateString("en-CA");
const createWrongReasonCounts = () => Object.fromEntries(WRONG_REASONS.map((reason) => [reason, 0])) as WrongReasonCounts;
const getInitialMaxScore = (subject: string, category = "") => subject === KOREAN_READING_SET_SUBJECT ? (category === "독서론" ? "7" : "9") : "";

export default function RecordsPage() {
  const { user, addExam, gradingSystem, saveGradingSystem } = useApp();
  const [form, setForm] = useState(INITIAL);
  const [wrongReasons, setWrongReasons] = useState<WrongReasonCounts>(createWrongReasonCounts);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const availableSubjects = SUBJECTS_BY_GRADING_SYSTEM[Number(form.gradingSystem) as 5 | 9];
  const availableCategories = getKoreanSetCategories(form.subject);
  const hasSelectableMaxScore = form.subject === KOREAN_READING_SET_SUBJECT;
  const maxScore = hasSelectableMaxScore ? Number(form.maxScore) : getSubjectMaxScore(form.subject);

  useEffect(() => {
    const savedSubject = sessionStorage.getItem(SUBJECT_SESSION_KEY);
    const subjects = SUBJECTS_BY_GRADING_SYSTEM[gradingSystem];
    const subject = savedSubject && (subjects as readonly string[]).includes(savedSubject) ? savedSubject : subjects[0];
    const minutes = String(SUBJECT_TIMES[subject]);
    const categories = getKoreanSetCategories(subject);
    const category = categories[0] ?? "";
    setForm((current) => ({ ...current, subject, category, maxScore: getInitialMaxScore(subject, category), gradingSystem: String(gradingSystem), resultType: isScoreOnlySubject(subject) ? "none" : subject === "기타" ? current.resultType : "grade", usedMinutes: minutes, totalMinutes: minutes, date: current.date || today() }));
  }, [gradingSystem]);

  const update = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(form.score);
    const guessedScore = form.guessedScore === "" ? undefined : Number(form.guessedScore);
    if (guessedScore !== undefined && (!Number.isFinite(guessedScore) || guessedScore < 0 || guessedScore > score)) return setError("찍어서 맞은 점수는 0점부터 실제 점수까지 입력해 주세요.");
    const usedMinutes = Number(form.usedMinutes);
    const totalMinutes = Number(form.totalMinutes);
    const gradingSystem = Number(form.gradingSystem) as 5 | 9;
    const grade = Number(form.grade);
    const rank = Number(form.rank);
    const isKoreanSet = KOREAN_SET_SUBJECTS.includes(form.subject as (typeof KOREAN_SET_SUBJECTS)[number]);
    const resultType = isScoreOnlySubject(form.subject) ? "none" : form.subject === "기타" ? form.resultType : "grade";
    if (!user) return setError("먼저 Google 로그인이 필요합니다.");
    const invalidResult = resultType === "grade"
      ? grade < 1 || grade > gradingSystem
      : resultType === "rank"
        ? !Number.isInteger(rank) || rank < 1
        : resultType !== "none";
    if (!form.subject || (isKoreanSet && !form.category) || score < 0 || score > maxScore || invalidResult || usedMinutes <= 0 || totalMinutes <= 0 || usedMinutes > totalMinutes) return setError("입력값을 확인해 주세요.");
    setSaving(true);
    setError(null);
    try {
      const result = resultType === "grade"
        ? { resultType: "grade" as const, gradingSystem, grade }
        : resultType === "rank"
          ? { resultType: "rank" as const, rank }
          : { resultType: "none" as const };
      await addExam({ title: form.title.trim().slice(0, 80) || `${form.subject} ${form.category ? `#${form.category}` : ""}`.trim(), subject: form.subject, category: form.category || undefined, maxScore: hasSelectableMaxScore ? maxScore : undefined, ...result, date: form.date || today(), score, guessedScore, usedMinutes, totalMinutes, wrongReasons });
      setForm({ ...INITIAL, subject: form.subject, category: form.category, maxScore: form.maxScore, gradingSystem: String(gradingSystem), resultType, usedMinutes: form.totalMinutes, totalMinutes: form.totalMinutes, date: today() });
      setWrongReasons(createWrongReasonCounts());
    } catch (saveError) {
      console.error("시험 기록 저장 실패", saveError);
      const code = saveError instanceof FirebaseError ? saveError.code : "unknown";
      setError(code === "permission-denied"
        ? "기록 저장 권한을 확인하지 못했습니다. 다시 로그인한 뒤 시도해 주세요."
        : "기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    }
    finally { setSaving(false); }
  };

  return (
    <>
      <header className="page-heading"><span>SIMPLE INPUT</span><h1>간단히 기록하기</h1><p>핵심 결과만 입력하면 MOSIS가 나머지를 분석합니다.</p></header>
      <Link className="records-link" href="/records/list"><ClipboardList size={18} /><span><strong>저장된 기록 보기</strong><small>기존 시험 기록을 확인하거나 삭제합니다.</small></span><ChevronRight size={16} /></Link>
      <form className="content-card record-form" onSubmit={submit}>
        <div className="section-heading"><div><span>QUICK RECORD</span><h2>시험 결과 입력</h2></div><Plus size={19} /></div>
        <div className="record-primary-grid">
          <label>등급제<select value={form.gradingSystem} onChange={(e) => { const system = Number(e.target.value) as 5 | 9; const subjects = SUBJECTS_BY_GRADING_SYSTEM[system]; setWrongReasons(createWrongReasonCounts()); setForm((current) => { const subject = (subjects as readonly string[]).includes(current.subject) ? current.subject : subjects[0]; const categories = getKoreanSetCategories(subject); const category = categories[0] ?? ""; const minutes = String(SUBJECT_TIMES[subject]); sessionStorage.setItem(SUBJECT_SESSION_KEY, subject); return { ...current, gradingSystem: e.target.value, subject, category, maxScore: getInitialMaxScore(subject, category), resultType: isScoreOnlySubject(subject) ? "none" : subject === "기타" ? current.resultType : "grade", grade: "", rank: "", score: subject === current.subject ? current.score : "", guessedScore: subject === current.subject ? current.guessedScore : "", usedMinutes: minutes, totalMinutes: minutes }; }); void saveGradingSystem(system); }}><option value="5">5등급제</option><option value="9">9등급제</option></select></label>
          <label>과목<select value={form.subject} onChange={(e) => { const subject = e.target.value; const categories = getKoreanSetCategories(subject); const category = categories[0] ?? ""; const minutes = String(SUBJECT_TIMES[subject]); sessionStorage.setItem(SUBJECT_SESSION_KEY, subject); setWrongReasons(createWrongReasonCounts()); setForm((current) => ({ ...current, subject, category, maxScore: getInitialMaxScore(subject, category), resultType: isScoreOnlySubject(subject) ? "none" : subject === "기타" ? current.resultType : "grade", grade: "", rank: "", score: "", guessedScore: "", usedMinutes: minutes, totalMinutes: minutes })); }}>{availableSubjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select></label>
        </div>
        {!!availableCategories.length && <div className="category-section"><span>카테고리</span><div className="category-tags">{availableCategories.map((category) => <button className={form.category === category ? "active" : ""} type="button" key={category} onClick={() => setForm((current) => ({ ...current, category, maxScore: getInitialMaxScore(current.subject, category), score: "", guessedScore: "" }))}>#{category}</button>)}</div></div>}
        <div className="input-cluster">
          <span>성적</span>
          {form.subject === "기타" && <label>성적 기준<select value={form.resultType} onChange={(e) => setForm((current) => ({ ...current, resultType: e.target.value, grade: "", rank: "" }))}><option value="grade">등급</option><option value="rank">등수</option><option value="none">미선택</option></select></label>}
          <div className="form-grid paired-fields">
            {form.resultType === "grade" && <label>받은 등급<select value={form.grade} onChange={(e) => update("grade", e.target.value)} required><option value="">선택</option>{Array.from({ length: Number(form.gradingSystem) }, (_, index) => index + 1).map((grade) => <option value={grade} key={grade}>{grade}등급</option>)}</select></label>}
            {form.resultType === "rank" && <label>받은 등수<input type="number" min="1" step="1" inputMode="numeric" value={form.rank} onChange={(e) => update("rank", e.target.value)} placeholder="예: 12" required /></label>}
            {hasSelectableMaxScore && <label>만점 점수<select value={form.maxScore} onChange={(e) => setForm((current) => ({ ...current, maxScore: e.target.value, score: "", guessedScore: "" }))}>{KOREAN_READING_MAX_SCORES.map((score) => <option value={score} key={score}>{score}점</option>)}</select></label>}
            <label>점수<input type="number" min="0" max={maxScore} inputMode="decimal" value={form.score} onChange={(e) => update("score", e.target.value)} placeholder={`0–${maxScore}`} required /></label>
            <label>찍어서 맞은 점수 (선택)<input type="number" min="0" max={form.score || maxScore} step="any" inputMode="decimal" value={form.guessedScore} onChange={(e) => update("guessedScore", e.target.value)} placeholder="없으면 0점" /></label>
          </div>
          <p className="analysis-note">찍어서 맞힌 문제의 배점 합계를 입력하세요. 예상 점수 = 실제 점수 − 찍어서 맞은 점수. 비워두면 미입력으로 저장됩니다.</p>
        </div>
        <div className="wrong-reason-section">
          <div><span>틀린 이유</span><small>오답 한 문제마다 해당 태그를 눌러주세요.</small>{Object.values(wrongReasons).some((count) => count > 0) && <button type="button" onClick={() => setWrongReasons(createWrongReasonCounts())}>초기화</button>}</div>
          <div className="wrong-reason-tags">{WRONG_REASONS.map((reason) => <button className={wrongReasons[reason] > 0 ? "active" : ""} type="button" key={reason} onClick={() => setWrongReasons((current) => ({ ...current, [reason]: Math.min(100, current[reason] + 1) }))}>{reason} <strong>#{wrongReasons[reason]}</strong></button>)}</div>
        </div>
        <details className="optional-fields"><summary>시험 이름·날짜·시간 직접 설정</summary><div className="optional-field-grid"><label>시험 이름<input value={form.title} maxLength={80} onChange={(e) => update("title", e.target.value)} placeholder={`${form.subject} 모의고사로 자동 저장`} /></label><label>응시일<input type="date" value={form.date} onChange={(e) => update("date", e.target.value)} /></label></div><div className="input-cluster"><span>풀이 시간</span><div className="form-grid paired-fields"><label>푼 시간<input type="number" min="1" max={form.totalMinutes} inputMode="numeric" value={form.usedMinutes} onChange={(e) => update("usedMinutes", e.target.value)} placeholder={`최대 ${form.totalMinutes}분`} required /></label><label>전체 시간{form.subject === "기타" ? <select value={form.totalMinutes} onChange={(e) => setForm((current) => ({ ...current, usedMinutes: e.target.value, totalMinutes: e.target.value }))}>{TIME_OPTIONS.map((minutes) => <option value={minutes} key={minutes}>{minutes}분</option>)}</select> : <div className="fixed-time">{form.totalMinutes}분<small>과목 기준</small></div>}</label></div></div></details>
        {error && <p className="form-error">{error}</p>}
        <button className="primary-button" disabled={!user || saving}>{saving ? "저장 중" : "저장하고 분석 시작"}</button>
      </form>
      <div className="page-symbol"><ClipboardList size={20} /> 기록은 Google 계정별로 분리 저장됩니다.</div>
    </>
  );
}
