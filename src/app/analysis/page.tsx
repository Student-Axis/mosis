"use client";

import { Activity, Award, Clock3, Gauge, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/components/app-provider";
import { EmptyState } from "@/components/empty-state";
import { calculateAnalytics, formatDate } from "@/lib/analytics";

export default function AnalysisPage() {
  const { records } = useApp();
  const [selectedSubject, setSelectedSubject] = useState("전체");
  const subjects = useMemo(() => Array.from(new Set(records.map((record) => record.subject ?? "미분류"))), [records]);
  const filteredRecords = useMemo(() => selectedSubject === "전체" ? records : records.filter((record) => (record.subject ?? "미분류") === selectedSubject), [records, selectedSubject]);
  const analytics = useMemo(() => calculateAnalytics(filteredRecords), [filteredRecords]);
  const densityPoints = analytics.scoreDensity.map((point) => `${point.score},${55 - point.percent * .45}`).join(" ");
  const densityArea = `M 0 55 L ${analytics.scoreDensity.map((point) => `${point.score} ${55 - point.percent * .45}`).join(" L ")} L 100 55 Z`;
  return (
    <>
      <header className="page-heading"><span>ANALYSIS</span><h1>상세 분석</h1><p>실제 기록에서 시간 효율과 성적 변동을 계산합니다.</p></header>
      <section className="analysis-scope">
        <div className="analysis-scope-toggle" aria-label="분석 범위 선택"><button className={selectedSubject === "전체" ? "active" : ""} type="button" onClick={() => setSelectedSubject("전체")}>전체</button><button className={selectedSubject !== "전체" ? "active" : ""} type="button" onClick={() => setSelectedSubject(subjects[0] ?? "전체")}>과목별</button></div>
        {selectedSubject !== "전체" && <select aria-label="분석할 과목" value={selectedSubject} onChange={(event) => setSelectedSubject(event.target.value)}>{subjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select>}
        <small>{selectedSubject === "전체" ? `${records.length}개 전체 기록` : `${selectedSubject} ${filteredRecords.length}개 기록`} 분석 중</small>
      </section>
      <section className="analysis-summary">
        <article><Gauge size={17} /><span>평균 점수</span><strong>{analytics.averageScore === null ? "—" : `${analytics.averageScore.toFixed(1)}점`}</strong></article>
        <article><Award size={17} /><span>최고 점수</span><strong>{analytics.bestScore === null ? "—" : `${analytics.bestScore}점`}</strong></article>
        <article><Clock3 size={17} /><span>평균 시간 사용</span><strong>{analytics.averageTimeRatio === null ? "—" : `${analytics.averageTimeRatio.toFixed(0)}%`}</strong></article>
        <article><TrendingUp size={17} /><span>최근 상승폭</span><strong>{analytics.trendDifference === null ? "—" : `${analytics.trendDifference > 0 ? "+" : ""}${analytics.trendDifference.toFixed(1)}점`}</strong></article>
      </section>
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>SUBJECT COMPARISON</span><h2>과목별 평균 비교</h2></div><span className="count-badge">{analytics.subjectStats.length}과목</span></div>
        {analytics.subjectStats.length ? <><div className="subject-score-bars">{analytics.subjectStats.map((subject) => <div key={subject.subject}><span>{subject.subject}</span><i><b style={{ width: `${subject.averageScore}%` }} /></i><strong>{subject.averageScore.toFixed(1)}</strong></div>)}</div><div className="subject-analysis-list">{analytics.subjectStats.map((subject) => <article key={subject.subject}><div><strong>{subject.subject}</strong><small>{subject.count}회 · 최고 {subject.bestScore}점{subject.latestGrade ? ` · 최근 ${subject.latestGrade}등급` : ""}</small></div><span><strong>{subject.averageScore.toFixed(1)}점</strong><small>평균 · 시간 ${subject.averageTimeRatio.toFixed(0)}%</small></span></article>)}</div></> : <EmptyState message="과목이 포함된 기록이 필요합니다" />}
      </section>}
      <section className="content-card">
        <div className="section-heading"><div><span>CORRELATION</span><h2>풀이 시간 대비 점수</h2></div><strong className="large-stat">{analytics.correlation === null ? "—" : analytics.correlation.toFixed(2)}</strong></div>
        {filteredRecords.length >= 2 ? <><div className="scatter-legend"><span><i />일반 기록</span><span><i className="outlier" />이상치</span></div><div className="scatter-chart"><span className="axis-title axis-score">점수</span><span className="axis-title axis-time">시간 비율</span>{filteredRecords.map((record) => { const ratio = Math.min(100, Math.round((record.usedMinutes / record.totalMinutes) * 100)); const isOutlier = analytics.outliers.some((outlier) => outlier.id === record.id); return <i className={isOutlier ? "outlier-point" : ""} key={record.id} title={`${record.title}: ${record.score}점, ${ratio}%`} style={{ left: `${ratio}%`, bottom: `${record.score}%` }}>{isOutlier && <b>{record.score}</b>}</i>; })}</div></> : <EmptyState message="2회 이상 기록하면 분포를 확인할 수 있습니다" />}
      </section>
      <section className="content-card">
        <div className="section-heading"><div><span>CONSISTENCY</span><h2>점수 추이 · 일관성</h2></div><div className="consistency"><small>표준편차</small><strong>{analytics.standardDeviation === null ? "—" : `${analytics.standardDeviation.toFixed(1)}점`}</strong></div></div>
        {filteredRecords.length ? <div className="trend-chart">{filteredRecords.slice(0, 10).reverse().map((record) => <div className="trend-column" key={record.id}><span>{record.score}</span><i style={{ height: `${Math.max(8, record.score)}%` }} /><small>{formatDate(record.date)}</small></div>)}</div> : <EmptyState message="점수 기록이 필요합니다" />}
        <p className="analysis-note">{analytics.consistencyLabel}</p>
      </section>
      <section className="content-card">
        <div className="section-heading"><div><span>CONTINUOUS DISTRIBUTION</span><h2>연속 점수 분포</h2></div><TrendingUp size={19} /></div>
        {filteredRecords.length ? <div className="density-chart"><svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="0점부터 100점까지 연속 점수 분포"><path d={densityArea} /><polyline points={densityPoints} /></svg><div><span>0점</span><span>25점</span><span>50점</span><span>75점</span><span>100점</span></div><p>기록된 점수를 연속 밀도 곡선으로 변환한 상대 분포입니다.</p></div> : <EmptyState message="기록 후 실제 분포를 계산합니다" />}
      </section>
      <section className="content-card">
        <div className="section-heading"><div><span>OUTLIERS</span><h2>이상치</h2></div><span className="count-badge">{analytics.outliers.length}개</span></div>
        {filteredRecords.length ? <div className="outlier-list">{analytics.outliers.length ? analytics.outliers.map((record) => <div key={record.id}><Activity size={16} /><span><strong>{record.title} · {record.score}점</strong><small>{record.reason} · 시간 {Math.round((record.usedMinutes / record.totalMinutes) * 100)}%</small></span></div>) : <p>현재 통계 기준에서 발견된 이상치가 없습니다.</p>}</div> : <EmptyState message="기록 후 이상치를 탐지합니다" />}
      </section>
    </>
  );
}
