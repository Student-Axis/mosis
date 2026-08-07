"use client";

import Link from "next/link";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-provider";
import { EmptyState } from "@/components/empty-state";
import { getWrongReasonCount, WRONG_REASONS } from "@/lib/analytics";

export default function RecordListPage() {
  const { records, removeExam } = useApp();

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
                <div className="score-chip">{record.score}{record.maxScore ? `/${record.maxScore}` : ""}</div>
                <div><strong>{record.title}</strong><span>{record.subject ? `${record.subject} · ` : ""}{record.category ? `#${record.category} · ` : ""}{record.grade && record.gradingSystem ? `${record.grade}등급(${record.gradingSystem}등급제) · ` : record.rank ? `${record.rank}등 · ` : ""}{record.date} · {record.usedMinutes}/{record.totalMinutes}분</span>{record.wrongReasons && WRONG_REASONS.some((reason) => getWrongReasonCount(record, reason) > 0) && <div className="record-reason-tags">{WRONG_REASONS.filter((reason) => getWrongReasonCount(record, reason) > 0).map((reason) => <small key={reason}>{reason} #{getWrongReasonCount(record, reason)}</small>)}</div>}</div>
                <button type="button" aria-label={`${record.title} 삭제`} onClick={() => removeExam(record.id)}><Trash2 size={16} /></button>
              </article>
            ))}
          </div>
        ) : <EmptyState message="저장된 시험 기록이 없습니다" />}
      </section>
    </>
  );
}
