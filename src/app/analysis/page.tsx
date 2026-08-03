"use client";

import { Activity, Award, CalendarDays, Clock3, Gauge, Scale, Target, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/app-provider";
import { EmptyState } from "@/components/empty-state";
import { calculateAnalytics, estimateQuestionDeviation, formatDate } from "@/lib/analytics";
import { getSubjectMaxScore } from "@/lib/subjects";

export default function AnalysisPage() {
  const { records, goalScores, goalGrades } = useApp();
  const [selectedSubject, setSelectedSubject] = useState("전체");
  const subjects = useMemo(() => Array.from(new Set(records.map((record) => record.subject ?? "미분류"))), [records]);
  const filteredRecords = useMemo(() => selectedSubject === "전체" ? records : records.filter((record) => (record.subject ?? "미분류") === selectedSubject), [records, selectedSubject]);
  const analytics = useMemo(() => calculateAnalytics(filteredRecords), [filteredRecords]);
  const subjectsByScore = useMemo(() => [...analytics.subjectStats].sort((first, second) => first.scoreRank - second.scoreRank), [analytics.subjectStats]);
  const densityPoints = analytics.scoreDensity.map((point) => `${point.score},${55 - point.percent * .45}`).join(" ");
  const densityArea = `M 0 55 L ${analytics.scoreDensity.map((point) => `${point.score} ${55 - point.percent * .45}`).join(" L ")} L 100 55 Z`;
  const selectedGoalScore = selectedSubject === "전체" ? null : goalScores[selectedSubject] ?? null;
  const selectedGoalGrade = selectedSubject === "전체" ? null : goalGrades[selectedSubject] ?? null;
  const selectedMaxScore = getSubjectMaxScore(selectedSubject);
  const latestRecord = filteredRecords[0] ?? null;
  const achievedCount = selectedGoalScore === null ? 0 : filteredRecords.filter((record) => record.score >= selectedGoalScore).length;
  const achievementRate = selectedGoalScore === null || !filteredRecords.length ? null : (achievedCount / filteredRecords.length) * 100;
  const averageGoalGap = selectedGoalScore === null || analytics.averageScore === null ? null : analytics.averageScore - selectedGoalScore;
  const latestGoalGap = selectedGoalScore === null || !latestRecord ? null : latestRecord.score - selectedGoalScore;
  const goalInsight = selectedGoalScore === null || !latestRecord
    ? null
    : latestGoalGap! >= 0 && (averageGoalGap ?? -1) >= 0
      ? "최근 점수와 과목 평균이 모두 목표 이상입니다. 현재 흐름을 안정적으로 유지해 보세요."
      : latestGoalGap! >= 0
        ? "최근 시험은 목표를 달성했지만 과목 평균은 아직 목표 아래입니다. 달성 흐름을 반복하는 것이 중요합니다."
        : (averageGoalGap ?? -1) >= 0
          ? "과목 평균은 목표 이상이지만 최근 시험은 목표에 못 미쳤습니다. 최근 하락 원인을 점검해 보세요."
          : `최근 점수 기준 목표까지 ${Math.abs(latestGoalGap!)}점 남았습니다.`;
  const trendRecords = filteredRecords.slice(0, 10).reverse();
  const trendScores = trendRecords.map((record) => record.score);
  const trendScaleScores = selectedGoalScore === null ? trendScores : [...trendScores, selectedGoalScore];
  const trendMinimum = trendScaleScores.length ? Math.min(...trendScaleScores) : 0;
  const trendMaximum = trendScaleScores.length ? Math.max(...trendScaleScores) : 100;
  const trendFloor = Math.max(0, Math.floor((trendMinimum - 5) / 10) * 10);
  const trendCeiling = Math.min(100, Math.max(trendFloor + 10, Math.ceil((trendMaximum + 5) / 10) * 10));
  const trendCoordinates = trendRecords.map((record, index) => ({
    record,
    x: trendRecords.length === 1 ? 50 : 4 + (index / (trendRecords.length - 1)) * 92,
    y: 4 + ((trendCeiling - record.score) / (trendCeiling - trendFloor)) * 48,
  }));
  const trendLine = trendCoordinates.map((point) => `${point.x} ${point.y}`).join(" L ");
  const trendArea = trendCoordinates.length ? `M ${trendCoordinates[0].x} 54 L ${trendLine} L ${trendCoordinates.at(-1)?.x ?? 96} 54 Z` : "";
  const latestChange = trendScores.length >= 2 ? trendScores.at(-1)! - trendScores.at(-2)! : null;
  const goalLineY = selectedGoalScore === null ? null : 4 + ((trendCeiling - selectedGoalScore) / (trendCeiling - trendFloor)) * 48;
  const radarSubjects = subjectsByScore;
  const radarPoint = (index: number, value: number, radius = 34) => {
    const angle = -Math.PI / 2 + (index / radarSubjects.length) * Math.PI * 2;
    const distance = radius * (value / 100);
    return { x: 50 + Math.cos(angle) * distance, y: 50 + Math.sin(angle) * distance };
  };
  const radarPolygon = radarSubjects.map((subject, index) => { const point = radarPoint(index, subject.averageScore); return `${point.x},${point.y}`; }).join(" ");
  const goalComparisons = useMemo(() => Object.entries(goalScores).map(([subject, goalScore]) => {
    const subjectRecords = records.filter((record) => record.subject === subject);
    const averageScore = subjectRecords.length ? subjectRecords.reduce((sum, record) => sum + record.score, 0) / subjectRecords.length : null;
    const achievedCount = subjectRecords.filter((record) => record.score >= goalScore).length;
    return {
      subject,
      goalScore,
      goalGrade: goalGrades[subject] ?? null,
      latestScore: subjectRecords[0]?.score ?? null,
      averageScore,
      averageGap: averageScore === null ? null : averageScore - goalScore,
      achievedCount,
      recordCount: subjectRecords.length,
      achievementRate: subjectRecords.length ? (achievedCount / subjectRecords.length) * 100 : null,
      maxScore: getSubjectMaxScore(subject),
    };
  }).sort((first, second) => (second.achievementRate ?? -1) - (first.achievementRate ?? -1)), [goalGrades, goalScores, records]);
  const questionDeviation = selectedSubject === "전체" ? null : estimateQuestionDeviation(selectedSubject, analytics.standardDeviation);
  return (
    <>
      <header className="page-heading"><span>ANALYSIS</span><h1>상세 분석</h1><p>실제 기록에서 시간 효율과 성적 변동을 계산합니다.</p></header>
      <section className="analysis-scope">
        <div className="analysis-scope-toggle" aria-label="분석 범위 선택"><button className={selectedSubject === "전체" ? "active" : ""} type="button" onClick={() => setSelectedSubject("전체")}>전체</button><button className={selectedSubject !== "전체" ? "active" : ""} type="button" onClick={() => setSelectedSubject(subjects[0] ?? "전체")}>과목별</button></div>
        {selectedSubject !== "전체" && <select aria-label="분석할 과목" value={selectedSubject} onChange={(event) => setSelectedSubject(event.target.value)}>{subjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select>}
        <small>{selectedSubject === "전체" ? `${subjects.length}개 과목 · ${records.length}개 기록 비교 중` : `${selectedSubject} ${filteredRecords.length}개 기록 분석 중`}</small>
      </section>
      {selectedSubject !== "전체" && <section className="analysis-summary">
        <article><Gauge size={17} /><span>평균 점수</span><strong>{analytics.averageScore === null ? "—" : `${analytics.averageScore.toFixed(1)}점`}</strong></article>
        <article><Award size={17} /><span>최고 점수</span><strong>{analytics.bestScore === null ? "—" : `${analytics.bestScore}점`}</strong></article>
        <article><Clock3 size={17} /><span>평균 시간 사용</span><strong>{analytics.averageTimeRatio === null ? "—" : `${analytics.averageTimeRatio.toFixed(0)}%`}</strong></article>
        <article><TrendingUp size={17} /><span>최근 상승폭</span><strong>{analytics.trendDifference === null ? "—" : `${analytics.trendDifference > 0 ? "+" : ""}${analytics.trendDifference.toFixed(1)}점`}</strong></article>
      </section>}
      {selectedSubject !== "전체" && <section className="content-card">
        <div className="section-heading"><div><span>TARGET PERFORMANCE</span><h2>목표 대비 성과</h2></div><Target size={19} /></div>
        {selectedGoalScore !== null ? <>
          <div className="goal-analysis-grid">
            <article><small>설정 목표</small><strong>{selectedGoalGrade ? `${selectedGoalGrade.grade}등급(${selectedGoalGrade.gradingSystem}등급제) · ` : ""}{selectedGoalScore}점</strong></article>
            <article><small>최근 목표 차이</small><strong className={(latestGoalGap ?? 0) >= 0 ? "positive" : "negative"}>{latestGoalGap === null ? "—" : `${latestGoalGap > 0 ? "+" : ""}${latestGoalGap}점`}</strong></article>
            <article><small>평균 목표 차이</small><strong className={(averageGoalGap ?? 0) >= 0 ? "positive" : "negative"}>{averageGoalGap === null ? "—" : `${averageGoalGap > 0 ? "+" : ""}${averageGoalGap.toFixed(1)}점`}</strong></article>
            <article><small>목표 달성률</small><strong>{achievementRate === null ? "—" : `${achievementRate.toFixed(0)}%`}<em>{filteredRecords.length ? `${achievedCount}/${filteredRecords.length}회` : ""}</em></strong></article>
          </div>
          {filteredRecords.length > 0 && <div className="goal-history-list">{filteredRecords.slice(0, 5).map((record) => <div key={record.id}><small>{formatDate(record.date)}</small><i><b style={{ width: `${(record.score / selectedMaxScore) * 100}%` }} /><em style={{ left: `${(selectedGoalScore / selectedMaxScore) * 100}%` }} /></i><strong>{record.score}점</strong><span className={record.score >= selectedGoalScore ? "achieved" : "missed"}>{record.score >= selectedGoalScore ? "달성" : `${selectedGoalScore - record.score}점 부족`}</span></div>)}</div>}
          {goalInsight && <p className="analysis-note target-note">{goalInsight}</p>}
        </> : <div className="goal-analysis-empty"><Target size={20} /><p>{selectedSubject} 목표를 설정하면 점수 차이와 달성률을 분석합니다.</p><Link href="/goals">목표 설정하기</Link></div>}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>SUBJECT COMPARISON</span><h2>과목별 점수 · 시간 비교</h2></div><span className="count-badge">{subjectsByScore.length}과목</span></div>
        {subjectsByScore.length ? <><div className="subject-score-bars">{subjectsByScore.map((subject) => <div key={subject.subject}><span>{subject.scoreRank}위 {subject.subject}</span><i><b style={{ width: `${subject.averageScore}%` }} /></i><strong>{subject.rawAverageScore.toFixed(1)}/{subject.maxScore}</strong></div>)}</div><div className="subject-analysis-list">{subjectsByScore.map((subject) => <article key={subject.subject}><div><strong>{subject.subject}</strong><small>{subject.count}회 · 최고 {subject.bestScore}/{subject.maxScore}점{subject.latestGrade ? ` · 최근 ${subject.latestGrade}등급` : ""}</small></div><span><strong>평균 {subject.rawAverageScore.toFixed(1)}/{subject.maxScore}점</strong><small>만점 비율 기준 {subject.scoreRank}위 · 시간 {subject.averageTimeRatio.toFixed(0)}%</small></span></article>)}</div></> : <EmptyState message="과목이 포함된 기록이 필요합니다" />}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>TARGET OVERVIEW</span><h2>과목별 목표 대비 점수</h2></div><Target size={19} /></div>
        {goalComparisons.length ? <div className="goal-overview-list">{goalComparisons.map((item) => <article key={item.subject}>
          <div className="goal-overview-heading"><span><strong>{item.subject}</strong><small>목표 {item.goalGrade ? `${item.goalGrade.grade}등급 · ` : ""}{item.goalScore}/{item.maxScore}점</small></span><em className={(item.achievementRate ?? 0) >= 50 ? "positive" : "negative"}>{item.achievementRate === null ? "기록 없음" : `달성률 ${item.achievementRate.toFixed(0)}%`}</em></div>
          <div className="goal-overview-metrics"><span><small>최근 점수</small><strong>{item.latestScore === null ? "—" : `${item.latestScore}점`}</strong></span><span><small>평균 점수</small><strong>{item.averageScore === null ? "—" : `${item.averageScore.toFixed(1)}점`}</strong></span><span><small>평균 목표 차이</small><strong className={(item.averageGap ?? 0) >= 0 ? "positive" : "negative"}>{item.averageGap === null ? "—" : `${item.averageGap > 0 ? "+" : ""}${item.averageGap.toFixed(1)}점`}</strong></span></div>
          <div className="goal-overview-progress"><i><b style={{ width: `${item.achievementRate ?? 0}%` }} /></i><small>{item.recordCount ? `${item.achievedCount}/${item.recordCount}회 목표 달성` : "시험 기록을 추가하면 분석됩니다"}</small></div>
        </article>)}</div> : <div className="goal-analysis-empty"><Target size={20} /><p>과목별 목표를 설정하면 점수 데이터를 비교합니다.</p><Link href="/goals">목표 설정하기</Link></div>}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>AVERAGE RADAR</span><h2>과목별 평균 레이더</h2></div><span className="count-badge">평균 점수</span></div>
        {radarSubjects.length >= 3 ? <div className="radar-chart">
          <svg viewBox="0 0 100 100" role="img" aria-label="과목별 평균 점수 레이더 차트">
            {[20, 40, 60, 80, 100].map((level) => <polygon className="radar-grid" key={level} points={radarSubjects.map((_, index) => { const point = radarPoint(index, level); return `${point.x},${point.y}`; }).join(" ")} />)}
            {radarSubjects.map((subject, index) => { const edge = radarPoint(index, 100); return <line className="radar-axis" key={subject.subject} x1="50" y1="50" x2={edge.x} y2={edge.y} />; })}
            <polygon className="radar-data" points={radarPolygon} />
            {radarSubjects.map((subject, index) => { const point = radarPoint(index, subject.averageScore); return <circle className="radar-point" key={subject.subject} cx={point.x} cy={point.y} r="1.25"><title>{subject.subject} 평균 {subject.rawAverageScore.toFixed(1)}/{subject.maxScore}점</title></circle>; })}
            {radarSubjects.map((subject, index) => { const label = radarPoint(index, 100, 42); const anchor = label.x > 53 ? "start" : label.x < 47 ? "end" : "middle"; return <text className="radar-label" key={subject.subject} x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="middle">{subject.subject}</text>; })}
          </svg>
          <div className="radar-values">{radarSubjects.map((subject) => <span key={subject.subject}><i />{subject.subject}<strong>{subject.rawAverageScore.toFixed(1)}/{subject.maxScore}</strong></span>)}</div>
          <p>점수는 원점수로 표시하고, 차트 위치만 만점 비율에 맞춰 비교합니다.</p>
        </div> : <EmptyState message="3과목 이상 기록하면 평균 레이더를 확인할 수 있습니다" />}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>FREQUENCY CHECK</span><h2>며칠에 1번 보는지</h2></div><CalendarDays size={19} /></div>
        {analytics.subjectStats.length ? <div className="frequency-analysis-list">{analytics.subjectStats.map((subject) => {
          const tone = subject.balanceLabel.includes("편중") || subject.balanceLabel.includes("소홀") ? "warning" : subject.balanceLabel === "균형적인 편" ? "balanced" : "neutral";
          return <article key={subject.subject}>
            <div className="frequency-subject"><strong>{subject.subject}</strong><span className={`balance-badge ${tone}`}>{subject.balanceLabel}</span></div>
            <div className="frequency-metrics">
              <span><small>평균 응시 간격</small><strong>{subject.averageIntervalDays === null ? "2회부터 계산" : `${subject.averageIntervalDays.toFixed(1)}일에 1번`}</strong></span>
              <span><small>전체 응시 중</small><strong>{subject.frequencyShare.toFixed(0)}% <em>({subject.count}회)</em></strong></span>
              <span><small>평균 점수</small><strong>{subject.rawAverageScore.toFixed(1)}/{subject.maxScore}점 <em>만점 비율 기준 과목 중 {subject.scoreRank}위</em></strong></span>
            </div>
          </article>;
        })}</div> : <EmptyState message="과목이 포함된 기록이 필요합니다" />}
        {analytics.subjectStats.length > 0 && <p className="analysis-note balance-note"><Scale size={14} /> 편중 표시는 기록 6개 이상에서 응시 비중과 과목별 평균 점수를 함께 비교한 참고 신호입니다. 공부 시간이나 과목 중요도까지 뜻하지는 않습니다.</p>}
      </section>}
      {selectedSubject !== "전체" && <section className="content-card">
        <div className="section-heading"><div><span>CORRELATION</span><h2>풀이 시간 대비 점수</h2></div><strong className="large-stat">{analytics.correlation === null ? "—" : analytics.correlation.toFixed(2)}</strong></div>
        {filteredRecords.length >= 2 ? <><div className="scatter-legend"><span><i />일반 기록</span><span><i className="outlier" />이상치</span></div><div className="scatter-chart"><span className="axis-title axis-score">점수</span><span className="axis-title axis-time">시간 비율</span>{filteredRecords.map((record) => { const ratio = Math.min(100, Math.round((record.usedMinutes / record.totalMinutes) * 100)); const isOutlier = analytics.outliers.some((outlier) => outlier.id === record.id); return <i className={isOutlier ? "outlier-point" : ""} key={record.id} title={`${record.title}: ${record.score}점, ${ratio}%`} style={{ left: `${ratio}%`, bottom: `${record.score}%` }}>{isOutlier && <b>{record.score}</b>}</i>; })}</div></> : <EmptyState message="2회 이상 기록하면 분포를 확인할 수 있습니다" />}
      </section>}
      {selectedSubject !== "전체" && <section className="content-card">
        <div className="section-heading"><div><span>CONSISTENCY</span><h2>점수 추이 · 일관성</h2></div><div className="consistency"><small>표준편차</small><strong>{analytics.standardDeviation === null ? "—" : `${analytics.standardDeviation.toFixed(1)}점`}</strong></div></div>
        {trendRecords.length ? <div className="stock-trend">
          <div className="stock-quote"><span>최근 점수<strong>{trendScores.at(-1)}점</strong></span>{latestChange !== null && <em className={latestChange >= 0 ? "up" : "down"}>{latestChange > 0 ? "+" : ""}{latestChange.toFixed(0)}점</em>}</div>
          <div className="stock-chart-frame">
            <div className="stock-y-axis"><span>{trendCeiling}</span><span>{Math.round((trendCeiling + trendFloor) / 2)}</span><span>{trendFloor}</span></div>
            <svg viewBox="0 0 100 58" preserveAspectRatio="none" role="img" aria-label={`${selectedSubject} 최근 점수 추이`}>
              <defs><linearGradient id="trendAreaGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3976c5" stopOpacity=".18" /><stop offset="1" stopColor="#3976c5" stopOpacity=".02" /></linearGradient></defs>
              <path className="stock-area" d={trendArea} />
              {goalLineY !== null && <line className="stock-target" x1="4" y1={goalLineY} x2="96" y2={goalLineY} />}
              {trendCoordinates.length > 1 && <path className="stock-line" d={`M ${trendLine}`} />}
              {trendCoordinates.length === 1 && <circle className="stock-line-single" cx={trendCoordinates[0].x} cy={trendCoordinates[0].y} r="1.8" />}
              {trendCoordinates.length > 0 && <><line className="stock-latest-guide" x1={trendCoordinates.at(-1)!.x} y1={trendCoordinates.at(-1)!.y} x2={trendCoordinates.at(-1)!.x} y2="54" /><circle className="stock-latest-point" cx={trendCoordinates.at(-1)!.x} cy={trendCoordinates.at(-1)!.y} r="2"><title>{trendCoordinates.at(-1)!.record.date} · {trendCoordinates.at(-1)!.record.score}점</title></circle></>}
            </svg>
          </div>
          <div className="stock-dates">{trendRecords.map((record, index) => <small key={record.id} className={index > 0 && index < trendRecords.length - 1 && trendRecords.length > 5 ? "stock-date-hidden" : ""}>{formatDate(record.date)}</small>)}</div>
          <div className="stock-legend"><span><i className="score" />점수 추이</span>{selectedGoalScore !== null && <span><i className="target" />목표 {selectedGoalScore}점</span>}</div>
        </div> : <EmptyState message="점수 기록이 필요합니다" />}
        <p className="analysis-note">{analytics.consistencyLabel}</p>
        {questionDeviation && <div className="question-deviation"><span>문제 수로 환산하면</span><strong>평균에서 {questionDeviation.rangeLabel} 정도 변동</strong><small>표준편차를 문제 배점으로 환산한 참고값 · {questionDeviation.basis}</small></div>}
      </section>}
      {selectedSubject !== "전체" && <section className="content-card">
        <div className="section-heading"><div><span>CONTINUOUS DISTRIBUTION</span><h2>연속 점수 분포</h2></div><TrendingUp size={19} /></div>
        {filteredRecords.length ? <div className="density-chart"><svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label="0점부터 100점까지 연속 점수 분포"><path d={densityArea} /><polyline points={densityPoints} /></svg><div><span>0점</span><span>25점</span><span>50점</span><span>75점</span><span>100점</span></div><p>기록된 점수를 연속 밀도 곡선으로 변환한 상대 분포입니다.</p></div> : <EmptyState message="기록 후 실제 분포를 계산합니다" />}
      </section>}
      {selectedSubject !== "전체" && <section className="content-card">
        <div className="section-heading"><div><span>OUTLIERS</span><h2>이상치</h2></div><span className="count-badge">{analytics.outliers.length}개</span></div>
        {filteredRecords.length ? <div className="outlier-list">{analytics.outliers.length ? analytics.outliers.map((record) => <div key={record.id}><Activity size={16} /><span><strong>{record.title} · {record.score}점</strong><small>{record.reason} · 시간 {Math.round((record.usedMinutes / record.totalMinutes) * 100)}%</small></span></div>) : <p>현재 통계 기준에서 발견된 이상치가 없습니다.</p>}</div> : <EmptyState message="기록 후 이상치를 탐지합니다" />}
      </section>}
    </>
  );
}
