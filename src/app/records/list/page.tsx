"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { useApp, type NewExam } from "@/components/app-provider";
import { EmptyState } from "@/components/empty-state";
import { WRONG_REASONS, type ExamRecord, type WrongReasonCounts } from "@/lib/analytics";
import {
  getKoreanSetCategories,
  getSubjectMaxScore,
  isScoreOnlySubject,
  KOREAN_READING_MAX_SCORES,
  KOREAN_READING_SET_SUBJECT,
  SUBJECTS_BY_GRADING_SYSTEM,
  SUBJECT_TIMES,
} from "@/lib/subjects";

const ALL_SUBJECTS: readonly string[] = Array.from(new Set([
  ...SUBJECTS_BY_GRADING_SYSTEM[5],
  ...SUBJECTS_BY_GRADING_SYSTEM[9],
]));

type EditDraft = {
  title: string;
  subject: string;
  category: string;
  maxScore: string;
  resultType: "grade" | "rank" | "none";
  gradingSystem: "5" | "9";
  grade: string;
  rank: string;
  date: string;
  score: string;
  guessedScore: string;
  usedMinutes: string;
  totalMinutes: string;
  wrongReasons: WrongReasonCounts;
};
type EditTextField = Exclude<keyof EditDraft, "wrongReasons">;

const createWrongReasonCounts = (record: ExamRecord) => Object.fromEntries(
  WRONG_REASONS.map((reason) => [reason, record.wrongReasons?.[reason] ?? 0]),
) as WrongReasonCounts;

const getInitialMaxScore = (subject: string, category = "") =>
  subject === KOREAN_READING_SET_SUBJECT ? (category === "독서론" ? "7" : "9") : String(getSubjectMaxScore(subject));

function createEditDraft(record: ExamRecord): EditDraft {
  const subject = record.subject ?? "기타";
  const resultType = isScoreOnlySubject(subject)
    ? "none"
    : record.resultType ?? (record.rank ? "rank" : record.grade ? "grade" : subject === "기타" ? "none" : "grade");

  return {
    title: record.title,
    subject,
    category: record.category ?? "",
    maxScore: String(record.maxScore ?? getInitialMaxScore(subject, record.category)),
    resultType,
    gradingSystem: String(record.gradingSystem ?? 9) as "5" | "9",
    grade: record.grade ? String(record.grade) : "",
    rank: record.rank ? String(record.rank) : "",
    date: record.date,
    score: String(record.score),
    guessedScore: record.guessedScore === undefined ? "" : String(record.guessedScore),
    usedMinutes: String(record.usedMinutes),
    totalMinutes: String(record.totalMinutes),
    wrongReasons: createWrongReasonCounts(record),
  };
}

function RecordEditDialog({ record, onCancel, onSaved }: { record: ExamRecord; onCancel: () => void; onSaved: () => void }) {
  const { updateExam } = useApp();
  const [draft, setDraft] = useState<EditDraft>(() => createEditDraft(record));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const categories = getKoreanSetCategories(draft.subject);
  const scoreOnly = isScoreOnlySubject(draft.subject);
  const hasSelectableMaxScore = draft.subject === KOREAN_READING_SET_SUBJECT;
  const maximumScore = hasSelectableMaxScore ? Number(draft.maxScore) : getSubjectMaxScore(draft.subject);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onCancel();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onCancel, saving]);

  const update = (key: EditTextField, value: string) => setDraft((current) => ({ ...current, [key]: value }));

  const changeSubject = (subject: string) => {
    const nextCategories = getKoreanSetCategories(subject);
    const category = nextCategories[0] ?? "";
    const minutes = String(SUBJECT_TIMES[subject] ?? 50);
    setDraft((current) => ({
      ...current,
      subject,
      category,
      maxScore: getInitialMaxScore(subject, category),
      resultType: isScoreOnlySubject(subject) ? "none" : subject === "기타" ? current.resultType : "grade",
      gradingSystem: (SUBJECTS_BY_GRADING_SYSTEM[5] as readonly string[]).includes(subject) ? current.gradingSystem : "9",
      grade: "",
      rank: "",
      score: "", guessedScore: "",
      usedMinutes: minutes,
      totalMinutes: minutes,
    }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const score = Number(draft.score);
    const guessedScore = draft.guessedScore === "" ? undefined : Number(draft.guessedScore);
    if (guessedScore !== undefined && (!Number.isFinite(guessedScore) || guessedScore < 0 || guessedScore > score)) return setError("찍어서 맞은 점수는 0점부터 실제 점수까지 입력해 주세요.");
    const maxScore = Number(draft.maxScore);
    const usedMinutes = Number(draft.usedMinutes);
    const totalMinutes = Number(draft.totalMinutes);
    const gradingSystem = Number(draft.gradingSystem) as 5 | 9;
    const grade = Number(draft.grade);
    const rank = Number(draft.rank);
    const resultType = scoreOnly ? "none" : draft.subject === "기타" ? draft.resultType : "grade";
    const invalidResult = resultType === "grade"
      ? grade < 1 || grade > gradingSystem
      : resultType === "rank"
        ? !Number.isInteger(rank) || rank < 1
        : resultType !== "none";

    if (!draft.title.trim() || !draft.subject || (categories.length > 0 && !draft.category)
      || score < 0 || score > maximumScore || (hasSelectableMaxScore && !KOREAN_READING_MAX_SCORES.includes(maxScore as (typeof KOREAN_READING_MAX_SCORES)[number]))
      || invalidResult || usedMinutes <= 0 || totalMinutes <= 0 || usedMinutes > totalMinutes) {
      setError("입력값을 확인해 주세요.");
      return;
    }

    const result = resultType === "grade"
      ? { resultType: "grade" as const, gradingSystem, grade }
      : resultType === "rank"
        ? { resultType: "rank" as const, rank }
        : { resultType: "none" as const };
    const editedExam: NewExam = {
      title: draft.title.trim().slice(0, 80),
      subject: draft.subject,
      category: draft.category || undefined,
      maxScore: hasSelectableMaxScore ? maxScore : undefined,
      ...result,
      date: draft.date,
      score,
      guessedScore,
      usedMinutes,
      totalMinutes,
      wrongReasons: draft.wrongReasons,
    };

    setSaving(true);
    setError(null);
    try {
      await updateExam(record.id, editedExam);
      onSaved();
    } catch {
      setError("기록을 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.");
    } finally {
      setSaving(false);
    }
  };

  return <div className="record-edit-overlay" onMouseDown={() => !saving && onCancel()}>
    <form className="record-edit-dialog" role="dialog" aria-modal="true" aria-labelledby={`record-edit-title-${record.id}`} onMouseDown={(event) => event.stopPropagation()} onSubmit={submit}>
      <header><div><span>EDIT RECORD</span><h2 id={`record-edit-title-${record.id}`}>시험 기록 수정</h2></div><button type="button" aria-label="수정 취소" onClick={onCancel} disabled={saving}><X size={19} /></button></header>

      <div className="record-edit-grid">
        <label className="wide">시험 이름<input autoFocus maxLength={80} value={draft.title} onChange={(event) => update("title", event.target.value)} required /></label>
        <label>과목<select value={draft.subject} onChange={(event) => changeSubject(event.target.value)}>{ALL_SUBJECTS.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select></label>
        <label>응시일<input type="date" value={draft.date} onChange={(event) => update("date", event.target.value)} required /></label>
      </div>

      {categories.length > 0 && <div className="category-section"><span>카테고리</span><div className="category-tags">{categories.map((category) => <button className={draft.category === category ? "active" : ""} type="button" key={category} onClick={() => setDraft((current) => ({ ...current, category, maxScore: getInitialMaxScore(current.subject, category), score: "", guessedScore: "" }))}>#{category}</button>)}</div></div>}

      <div className="record-edit-grid record-edit-scores">
        {draft.subject === "기타" && <label>성적 기준<select value={draft.resultType} onChange={(event) => setDraft((current) => ({ ...current, resultType: event.target.value as EditDraft["resultType"], grade: "", rank: "" }))}><option value="grade">등급</option><option value="rank">등수</option><option value="none">미선택</option></select></label>}
        {draft.resultType === "grade" && !scoreOnly && <><label>등급제<select value={draft.gradingSystem} onChange={(event) => setDraft((current) => ({ ...current, gradingSystem: event.target.value as "5" | "9", grade: "" }))}><option value="5">5등급제</option><option value="9">9등급제</option></select></label><label>받은 등급<select value={draft.grade} onChange={(event) => update("grade", event.target.value)} required><option value="">선택</option>{Array.from({ length: Number(draft.gradingSystem) }, (_, index) => index + 1).map((grade) => <option value={grade} key={grade}>{grade}등급</option>)}</select></label></>}
        {draft.resultType === "rank" && !scoreOnly && <label>받은 등수<input type="number" min="1" step="1" inputMode="numeric" value={draft.rank} onChange={(event) => update("rank", event.target.value)} required /></label>}
        {hasSelectableMaxScore && <label>만점 점수<select value={draft.maxScore} onChange={(event) => setDraft((current) => ({ ...current, maxScore: event.target.value, score: "", guessedScore: "" }))}>{KOREAN_READING_MAX_SCORES.map((score) => <option value={score} key={score}>{score}점</option>)}</select></label>}
        <label>점수<input type="number" min="0" max={maximumScore} inputMode="decimal" value={draft.score} onChange={(event) => update("score", event.target.value)} required /></label>
        <label>찍어서 맞은 점수 (선택)<input type="number" min="0" max={draft.score || maximumScore} step="any" inputMode="decimal" value={draft.guessedScore} onChange={(event) => update("guessedScore", event.target.value)} placeholder="없으면 0점 · 비우면 미입력" /></label>
        <label>푼 시간<input type="number" min="1" max={draft.totalMinutes} inputMode="numeric" value={draft.usedMinutes} onChange={(event) => update("usedMinutes", event.target.value)} required /></label>
        <label>전체 시간<input type="number" min="1" inputMode="numeric" value={draft.totalMinutes} onChange={(event) => update("totalMinutes", event.target.value)} required /></label>
      </div>

      <div className="record-edit-reasons"><span>틀린 이유</span><div>{WRONG_REASONS.map((reason) => <label key={reason}><span>{reason}</span><input type="number" min="0" max="100" step="1" inputMode="numeric" value={draft.wrongReasons[reason]} onChange={(event) => setDraft((current) => ({ ...current, wrongReasons: { ...current.wrongReasons, [reason]: Math.max(0, Math.min(100, Number(event.target.value))) } }))} /></label>)}</div></div>

      {error && <p className="form-error">{error}</p>}
      <footer><button className="secondary-button" type="button" onClick={onCancel} disabled={saving}>취소</button><button className="primary-button" disabled={saving}><Check size={15} />{saving ? "저장 중" : "수정 저장"}</button></footer>
    </form>
  </div>;
}

export default function RecordListPage() {
  const { records, removeExam } = useApp();
  const [editingRecord, setEditingRecord] = useState<ExamRecord | null>(null);

  return (
    <>
      <header className="page-heading"><span>HISTORY</span><h1>저장된 기록</h1><p>입력한 시험 결과를 날짜순으로 확인합니다.</p></header>
      <Link className="records-link" href="/records"><Plus size={18} /><span><strong>새 시험 기록 작성</strong><small>점수와 풀이 시간을 입력합니다.</small></span><ChevronRight size={16} /></Link>
      <section className="content-card">
        <div className="section-heading"><div><span>RECORD LIST</span><h2>시험 기록</h2></div><span className="count-badge">{records.length}개</span></div>
        {records.length ? (
          <div className="record-list">
            {records.map((record) => (
              <article className="record-row" key={record.id}>
                <div className="score-chip">{record.maxScore ? `${record.score}/${record.maxScore}` : record.score}</div>
                <div><strong>{record.title}</strong><span>{record.subject ? `${record.subject} · ` : ""}{record.category ? `#${record.category} · ` : ""}{record.grade && record.gradingSystem ? `${record.grade}등급(${record.gradingSystem}등급제) · ` : record.rank ? `${record.rank}등 · ` : ""}{record.date} · {record.usedMinutes}/{record.totalMinutes}분</span>{record.wrongReasons && WRONG_REASONS.some((reason) => record.wrongReasons?.[reason]) && <div className="record-reason-tags">{WRONG_REASONS.filter((reason) => (record.wrongReasons?.[reason] ?? 0) > 0).map((reason) => <small key={reason}>{reason} #{record.wrongReasons?.[reason]}</small>)}</div>}</div>
                <div className="record-row-actions"><button type="button" aria-label={`${record.title} 수정`} onClick={() => setEditingRecord(record)}><Pencil size={16} /></button><button type="button" aria-label={`${record.title} 삭제`} onClick={() => { if (window.confirm("진짜로 삭제할까요?")) void removeExam(record.id); }}><Trash2 size={16} /></button></div>
              </article>
            ))}
          </div>
        ) : <EmptyState message="저장된 시험 기록이 없습니다" />}
      </section>
      {editingRecord && <RecordEditDialog key={editingRecord.id} record={editingRecord} onCancel={() => setEditingRecord(null)} onSaved={() => setEditingRecord(null)} />}
    </>
  );
}
