"use client";

import { Award, CalendarDays, Clock3, Gauge, Scale, Target, TrendingUp } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useApp } from "@/components/app-provider";
import { EmptyState } from "@/components/empty-state";
import { calculateAnalytics, estimateQuestionDeviation, getExpectedScore, type ExamRecord, formatDate } from "@/lib/analytics";
import { getSubjectMaxScore, isOverallComparisonSubject, KOREAN_LITERATURE_CATEGORIES, KOREAN_LITERATURE_SET_SUBJECT, KOREAN_READING_CATEGORIES, KOREAN_READING_MAX_SCORES, KOREAN_READING_SET_SUBJECT, KOREAN_SECTION_SUBJECTS, KOREAN_SET_SUBJECTS, MATH_MOCK_ANALYSIS_SUBJECT, MATH_MOCK_SUBJECTS, normalizeSubjectScore } from "@/lib/subjects";

const CHART_COLORS = ["#3976c5", "#77a35b", "#e6a34a", "#9569c8", "#d76565", "#4ba6a6", "#8b7658"];

function getRecordGrade(record: ExamRecord) {
  return record.resultType !== "none" && record.resultType !== "rank" && (record.resultType === "grade" || !record.rank) ? record.grade ?? null : null;
}

function isTrendTick(index: number, count: number) {
  return index === 0 || (index + 1) % 10 === 0 || (count < 10 && index === count - 1);
}

function getNiceChartStep(roughStep: number) {
  const magnitude = 10 ** Math.floor(Math.log10(Math.max(1, roughStep)));
  const normalizedStep = roughStep / magnitude;
  return (normalizedStep <= 1 ? 1 : normalizedStep <= 2 ? 2 : normalizedStep <= 5 ? 5 : 10) * magnitude;
}

function percentile(values: number[], ratio: number) {
  if (!values.length) return 0;
  const sorted = [...values].sort((first, second) => first - second);
  const position = (sorted.length - 1) * ratio;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function KoreanCategoryRadar({ title, subject, categories, records }: { title: string; subject: string; categories: readonly string[]; records: ExamRecord[] }) {
  const defaultMaxScore = getSubjectMaxScore(subject);
  const stats = categories.map((category) => {
    const categoryRecords = records.filter((record) => record.subject === subject && record.category === category);
    const averageScore = categoryRecords.length ? categoryRecords.reduce((sum, record) => sum + record.score, 0) / categoryRecords.length : null;
    const normalizedScore = categoryRecords.length
      ? categoryRecords.reduce((sum, record) => sum + normalizeSubjectScore(record.score, subject, record.maxScore), 0) / categoryRecords.length
      : 0;
    const maxScores = Array.from(new Set(categoryRecords.map((record) => record.maxScore ?? defaultMaxScore))).sort((first, second) => first - second);
    const scoreLabel = averageScore === null
      ? "기록 없음"
      : maxScores.length === 1
        ? `${averageScore.toFixed(1)}/${maxScores[0]}`
        : `${normalizedScore.toFixed(1)}%`;
    return { category, count: categoryRecords.length, normalizedScore, scoreLabel, maxScores };
  });
  const recordCount = stats.reduce((sum, item) => sum + item.count, 0);
  const point = (index: number, value: number, radius = 34) => {
    const angle = -Math.PI / 2 + (index / categories.length) * Math.PI * 2;
    const distance = radius * (value / 100);
    return { x: 50 + Math.cos(angle) * distance, y: 50 + Math.sin(angle) * distance };
  };
  const polygon = stats.map((item, index) => { const position = point(index, item.normalizedScore); return `${position.x},${position.y}`; }).join(" ");

  return <section className="content-card analysis-third">
    <div className="section-heading"><div><span>KOREAN CATEGORY RADAR</span><h2>{title}</h2></div><span className="count-badge">{recordCount}세트</span></div>
    {recordCount ? <div className="radar-chart">
      <svg viewBox="0 0 100 100" role="img" aria-label={`${title} 카테고리별 평균 점수 레이더 차트`}>
        {[20, 40, 60, 80, 100].map((level) => <polygon className="radar-grid" key={level} points={stats.map((_, index) => { const position = point(index, level); return `${position.x},${position.y}`; }).join(" ")} />)}
        {stats.map((item, index) => { const edge = point(index, 100); return <line className="radar-axis" key={item.category} x1="50" y1="50" x2={edge.x} y2={edge.y} />; })}
        <polygon className="radar-data" points={polygon} />
        {stats.map((item, index) => { const position = point(index, item.normalizedScore); return <circle className="radar-point" key={item.category} cx={position.x} cy={position.y} r="1.25"><title>#{item.category} 평균 {item.scoreLabel}{item.maxScores.length > 1 ? ` · ${item.maxScores.join("·")}점 만점 기록` : ""}</title></circle>; })}
        {stats.map((item, index) => { const label = point(index, 100, 42); const anchor = label.x > 53 ? "start" : label.x < 47 ? "end" : "middle"; return <text className="radar-label" key={item.category} x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="middle">#{item.category}</text>; })}
      </svg>
      <div className="radar-values">{stats.map((item) => <span key={item.category}><i />#{item.category}<strong>{item.scoreLabel}</strong></span>)}</div>
      <p>{subject === KOREAN_READING_SET_SUBJECT ? `기록별로 선택한 ${KOREAN_READING_MAX_SCORES.join("·")}점 만점 비율을 기준으로 비교합니다.` : `카테고리별 1세트 평균 점수를 ${defaultMaxScore}점 만점 비율로 비교합니다.`}</p>
    </div> : <EmptyState message={`${subject} 기록을 추가하면 카테고리 레이더를 확인할 수 있습니다`} />}
  </section>;
}

export default function AnalysisPage() {
  const { records, goalScores, goalGrades } = useApp();
  const [selectedSubject, setSelectedSubject] = useState("전체");
  const subjects = useMemo(() => {
    const recordedSubjects = new Set(records
      .filter((record) => (!KOREAN_SECTION_SUBJECTS.includes(record.subject as (typeof KOREAN_SECTION_SUBJECTS)[number]) || record.subject === "국어 선택과목")
        && !KOREAN_SET_SUBJECTS.includes(record.subject as (typeof KOREAN_SET_SUBJECTS)[number])
        && !MATH_MOCK_SUBJECTS.includes(record.subject as (typeof MATH_MOCK_SUBJECTS)[number]))
      .map((record) => record.subject ?? "미분류"));
    if (records.some((record) => KOREAN_SECTION_SUBJECTS.includes(record.subject as (typeof KOREAN_SECTION_SUBJECTS)[number]) || KOREAN_SET_SUBJECTS.includes(record.subject as (typeof KOREAN_SET_SUBJECTS)[number]))) recordedSubjects.add("국어");
    if (records.some((record) => MATH_MOCK_SUBJECTS.includes(record.subject as (typeof MATH_MOCK_SUBJECTS)[number]))) recordedSubjects.add(MATH_MOCK_ANALYSIS_SUBJECT);
    return Array.from(recordedSubjects);
  }, [records]);
  const overallRecords = useMemo(() => records.filter((record) => isOverallComparisonSubject(record.subject)), [records]);
  const overallSubjectCount = useMemo(() => new Set(overallRecords.map((record) => record.subject)).size, [overallRecords]);
  const filteredRecords = useMemo(() => {
    if (selectedSubject === "전체") return overallRecords;
    if (selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT) {
      return records
        .filter((record) => MATH_MOCK_SUBJECTS.includes(record.subject as (typeof MATH_MOCK_SUBJECTS)[number]))
        .map((record) => ({
          ...record,
          score: normalizeSubjectScore(record.score, record.subject),
          title: `${record.title} · ${record.subject?.replace("수학 ", "")} ${record.score}/${getSubjectMaxScore(record.subject)}`,
        }));
    }
    return records.filter((record) => (record.subject ?? "미분류") === selectedSubject);
  }, [overallRecords, records, selectedSubject]);
  const analytics = useMemo(() => calculateAnalytics(filteredRecords), [filteredRecords]);
  const guessingRecords = useMemo(() => {
    const selectedIds = new Set(filteredRecords.map((record) => record.id));
    return records.filter((record) => selectedIds.has(record.id));
  }, [records, filteredRecords]);
  const subjectsByScore = useMemo(() => [...analytics.subjectStats].sort((first, second) => first.scoreRank - second.scoreRank), [analytics.subjectStats]);
  const frequencySubjects = useMemo(() => [...analytics.subjectStats].sort((first, second) => second.count - first.count), [analytics.subjectStats]);
  const pieSlices = useMemo(() => {
    let start = 0;
    return frequencySubjects.map((subject, index) => {
      const end = start + subject.frequencyShare;
      const slice = { ...subject, color: CHART_COLORS[index % CHART_COLORS.length], start, end };
      start = end;
      return slice;
    });
  }, [frequencySubjects]);
  const pieGradient = pieSlices.length ? `conic-gradient(${pieSlices.map((slice) => `${slice.color} ${slice.start}% ${slice.end}%`).join(", ")})` : "none";
  const boxPlotSubjects = useMemo(() => subjectsByScore.map((subject) => {
    const subjectRecords = overallRecords.filter((record) => record.subject === subject.subject);
    const scores = subjectRecords.map((record) => normalizeSubjectScore(record.score, record.subject, record.maxScore));
    return {
      subject: subject.subject,
      scores: subjectRecords.map((record) => ({ id: record.id, title: record.title, rawScore: record.score, normalizedScore: normalizeSubjectScore(record.score, record.subject, record.maxScore) })),
      minimum: Math.min(...scores),
      firstQuartile: percentile(scores, .25),
      median: percentile(scores, .5),
      thirdQuartile: percentile(scores, .75),
      maximum: Math.max(...scores),
    };
  }), [overallRecords, subjectsByScore]);
  const subjectTrendMultiples = useMemo(() => subjectsByScore.map((subject, subjectIndex) => {
    const subjectRecords = overallRecords.filter((record) => record.subject === subject.subject).reverse();
    const points = subjectRecords.map((record, index) => ({
      record,
      score: normalizeSubjectScore(record.score, record.subject, record.maxScore),
      x: subjectRecords.length === 1 ? 50 : 5 + (index / (subjectRecords.length - 1)) * 90,
    }));
    const latestScore = points.at(-1)?.score ?? null;
    const change = points.length >= 2 ? points.at(-1)!.score - points[0].score : null;
    return { subject: subject.subject, color: CHART_COLORS[subjectIndex % CHART_COLORS.length], points, latestScore, change };
  }), [overallRecords, subjectsByScore]);
  const selectedGoalScore = selectedSubject === "전체" ? null : goalScores[selectedSubject] ?? null;
  const selectedGoalGrade = selectedSubject === "전체" ? null : goalGrades[selectedSubject] ?? null;
  const selectedMaxScore = getSubjectMaxScore(selectedSubject);
  const latestRecord = filteredRecords[0] ?? null;
  const latestGrade = latestRecord ? getRecordGrade(latestRecord) : null;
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
  const trendRecords = [...filteredRecords].reverse();
  const trendScores = trendRecords.map((record) => record.score);
  const trendGradeMaximum = trendRecords.some((record) => getRecordGrade(record) !== null && record.gradingSystem !== 5) ? 9 : 5;
  const formatDisplayedScore = (score: number) => selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT ? score.toFixed(1) : score.toString();
  const formatHeatmapScore = (score: number) => selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT
    ? score.toFixed(1)
    : Number.isInteger(score) ? score.toString() : score.toFixed(1);
  const formatHeatmapTime = (minutes: number) => Number.isInteger(minutes) ? minutes.toString() : minutes.toFixed(1);
  const trendScaleScores = selectedGoalScore === null ? trendScores : [...trendScores, selectedGoalScore];
  const trendMinimum = trendScaleScores.length ? Math.min(...trendScaleScores) : 0;
  const trendMaximum = trendScaleScores.length ? Math.max(...trendScaleScores) : 100;
  const trendFloor = Math.max(0, Math.floor((trendMinimum - 5) / 10) * 10);
  const trendCeiling = Math.min(100, Math.max(trendFloor + 10, Math.ceil((trendMaximum + 5) / 10) * 10));
  const trendCoordinates = trendRecords.map((record, index) => ({
    record,
    round: index + 1,
    x: trendRecords.length === 1 ? 50 : 4 + (index / (trendRecords.length - 1)) * 92,
    y: 4 + ((trendCeiling - record.score) / (trendCeiling - trendFloor)) * 48,
    gradeY: getRecordGrade(record) !== null
      ? 4 + ((record.grade! - 1) / (trendGradeMaximum - 1)) * 48
      : null,
  }));
  const trendLine = trendCoordinates.map((point) => `${point.x} ${point.y}`).join(" L ");
  const trendGradeLine = trendCoordinates.map((point, index) => point.gradeY === null ? "" : `${index > 0 && trendCoordinates[index - 1].gradeY !== null && (trendCoordinates[index - 1].record.gradingSystem ?? 9) === (point.record.gradingSystem ?? 9) ? "L" : "M"} ${point.x} ${point.gradeY}`).join(" ");
  const hasTrendGrades = trendCoordinates.some((point) => point.gradeY !== null);
  const trendTicks = trendCoordinates.filter((_, index) => isTrendTick(index, trendRecords.length));
  const trendArea = trendCoordinates.length ? `M ${trendCoordinates[0].x} 54 L ${trendLine} L ${trendCoordinates.at(-1)?.x ?? 96} 54 Z` : "";
  const latestChange = trendScores.length >= 2 ? trendScores.at(-1)! - trendScores.at(-2)! : null;
  const goalLineY = selectedGoalScore === null ? null : 4 + ((trendCeiling - selectedGoalScore) / (trendCeiling - trendFloor)) * 48;
  const heatmap = useMemo(() => {
    const subjectMaximumScore = getSubjectMaxScore(selectedSubject);
    const scores = filteredRecords.map((record) => record.score);
    const observedMinimumScore = scores.length ? Math.min(...scores) : 0;
    const observedMaximumScore = scores.length ? Math.max(...scores) : subjectMaximumScore;
    const observedScoreSpan = observedMaximumScore - observedMinimumScore;
    const scorePadding = observedScoreSpan > 0 ? Math.max(1, observedScoreSpan * .12) : Math.max(1, subjectMaximumScore * .05);
    const expandedMinimumScore = Math.max(0, observedMinimumScore - scorePadding);
    const expandedMaximumScore = Math.min(subjectMaximumScore, observedMaximumScore + scorePadding);
    const roughScoreStep = Math.max(1, (expandedMaximumScore - expandedMinimumScore) / 6);
    const niceScoreStep = getNiceChartStep(roughScoreStep);
    const minimumScore = Math.max(0, Math.floor(expandedMinimumScore / niceScoreStep) * niceScoreStep);
    let maximumScore = Math.min(subjectMaximumScore, Math.ceil(expandedMaximumScore / niceScoreStep) * niceScoreStep);
    if (maximumScore <= minimumScore) maximumScore = Math.min(subjectMaximumScore, minimumScore + niceScoreStep) || niceScoreStep;
    const rows = Math.max(1, Math.round((maximumScore - minimumScore) / niceScoreStep));
    const scoreBandSize = (maximumScore - minimumScore) / rows;
    const times = filteredRecords.map((record) => record.usedMinutes);
    const observedMinimumTime = times.length ? Math.min(...times) : 0;
    const observedMaximumTime = times.length ? Math.max(...times) : 10;
    const observedTimeSpan = observedMaximumTime - observedMinimumTime;
    const timePadding = observedTimeSpan > 0 ? Math.max(1, observedTimeSpan * .12) : Math.max(2, observedMaximumTime * .1);
    const expandedMinimumTime = Math.max(0, observedMinimumTime - timePadding);
    const expandedMaximumTime = observedMaximumTime + timePadding;
    const niceTimeStep = getNiceChartStep((expandedMaximumTime - expandedMinimumTime) / 8);
    const minimumTime = Math.max(0, Math.floor(expandedMinimumTime / niceTimeStep) * niceTimeStep);
    let maximumTime = Math.ceil(expandedMaximumTime / niceTimeStep) * niceTimeStep;
    if (maximumTime <= minimumTime) maximumTime = minimumTime + niceTimeStep;
    const columns = Math.max(1, Math.round((maximumTime - minimumTime) / niceTimeStep));
    const timeBandSize = (maximumTime - minimumTime) / columns;
    const counts = Array.from({ length: columns * rows }, () => 0);
    const scoresByCell = Array.from({ length: columns * rows }, () => [] as number[]);

    filteredRecords.forEach((record) => {
      const column = Math.min(columns - 1, Math.max(0, Math.floor(((record.usedMinutes - minimumTime) / (maximumTime - minimumTime)) * columns)));
      const rowFromBottom = Math.min(rows - 1, Math.floor(((record.score - minimumScore) / (maximumScore - minimumScore)) * rows));
      const row = rows - 1 - Math.max(0, rowFromBottom);
      counts[row * columns + column] += 1;
      scoresByCell[row * columns + column].push(record.score);
    });

    return {
      columns,
      rows,
      counts,
      scoresByCell,
      maximumCount: Math.max(1, ...counts),
      minimumScore,
      maximumScore,
      scoreBandSize,
      minimumTime,
      maximumTime,
      timeBandSize,
    };
  }, [filteredRecords, selectedSubject]);
  const radarSubjects = subjectsByScore;
  const radarPoint = (index: number, value: number, radius = 34) => {
    const angle = -Math.PI / 2 + (index / radarSubjects.length) * Math.PI * 2;
    const distance = radius * (value / 100);
    return { x: 50 + Math.cos(angle) * distance, y: 50 + Math.sin(angle) * distance };
  };
  const radarPolygon = radarSubjects.map((subject, index) => { const point = radarPoint(index, subject.averageScore); return `${point.x},${point.y}`; }).join(" ");
  const koreanSectionStats = useMemo(() => KOREAN_SECTION_SUBJECTS.map((subject) => {
    const sectionRecords = records.filter((record) => record.subject === subject);
    const maxScore = getSubjectMaxScore(subject);
    const averageScore = sectionRecords.length ? sectionRecords.reduce((sum, record) => sum + record.score, 0) / sectionRecords.length : null;
    return { subject, count: sectionRecords.length, maxScore, averageScore, normalizedScore: averageScore === null ? 0 : (averageScore / maxScore) * 100 };
  }), [records]);
  const koreanRadarPoint = (index: number, value: number, radius = 34) => {
    const angle = -Math.PI / 2 + (index / KOREAN_SECTION_SUBJECTS.length) * Math.PI * 2;
    const distance = radius * (value / 100);
    return { x: 50 + Math.cos(angle) * distance, y: 50 + Math.sin(angle) * distance };
  };
  const koreanRadarPolygon = koreanSectionStats.map((section, index) => { const point = koreanRadarPoint(index, section.normalizedScore); return `${point.x},${point.y}`; }).join(" ");
  const koreanSectionRecordCount = koreanSectionStats.reduce((sum, section) => sum + section.count, 0);
  const mathMockStats = useMemo(() => MATH_MOCK_SUBJECTS.map((subject) => {
    const subjectRecords = records.filter((record) => record.subject === subject);
    const maxScore = getSubjectMaxScore(subject);
    const averageScore = subjectRecords.length ? subjectRecords.reduce((sum, record) => sum + record.score, 0) / subjectRecords.length : null;
    const latestScore = subjectRecords[0]?.score ?? null;
    return {
      subject,
      count: subjectRecords.length,
      maxScore,
      averageScore,
      latestScore,
      normalizedScore: averageScore === null ? 0 : normalizeSubjectScore(averageScore, subject),
    };
  }), [records]);
  const mathMockRecordCount = mathMockStats.reduce((sum, section) => sum + section.count, 0);
  const goalComparisons = useMemo(() => Object.entries(goalScores).filter(([subject]) => isOverallComparisonSubject(subject)).map(([subject, goalScore]) => {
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
    <div className="analysis-page">
      <header className="page-heading"><span>ANALYSIS</span><h1>상세 분석</h1><p>실제 기록에서 시간 효율과 성적 변동을 계산합니다.</p></header>
      <section className="analysis-scope">
        <div className="analysis-scope-toggle" aria-label="분석 범위 선택"><button className={selectedSubject === "전체" ? "active" : ""} type="button" onClick={() => setSelectedSubject("전체")}>전체</button><button className={selectedSubject !== "전체" ? "active" : ""} type="button" onClick={() => setSelectedSubject(subjects[0] ?? "전체")}>과목별</button></div>
        {selectedSubject !== "전체" && <select aria-label="분석할 과목" value={selectedSubject} onChange={(event) => setSelectedSubject(event.target.value)}>{subjects.map((subject) => <option value={subject} key={subject}>{subject}</option>)}</select>}
        <small>{selectedSubject === "전체" ? `${overallSubjectCount}개 과목 · ${overallRecords.length}개 기록 비교 중` : `${selectedSubject} ${filteredRecords.length}개 기록 분석 중`}</small>
      </section>
      {selectedSubject !== "전체" && <section className="analysis-summary">
        <article><Gauge size={17} /><span>{selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT ? "평균 환산 점수" : "평균 점수"}</span><strong>{analytics.averageScore === null ? "—" : `${analytics.averageScore.toFixed(1)}점`}</strong></article>
        <article><Award size={17} /><span>{selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT ? "최고 환산 점수" : "최고 점수"}</span><strong>{analytics.bestScore === null ? "—" : `${analytics.bestScore.toFixed(selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT ? 1 : 0)}점`}</strong></article>
        <article><Clock3 size={17} /><span>평균 시간 사용</span><strong>{analytics.averageTimeRatio === null ? "—" : `${analytics.averageTimeRatio.toFixed(0)}%`}</strong></article>
        <article><TrendingUp size={17} /><span>최근 상승폭</span><strong>{analytics.trendDifference === null ? "—" : `${analytics.trendDifference > 0 ? "+" : ""}${analytics.trendDifference.toFixed(1)}점`}</strong></article>
      </section>}
      <section className="content-card">
        <div className="section-heading"><div><span>WRONG ANSWER ANALYSIS</span><h2>틀린 이유 분석</h2></div><span className="count-badge">오답 {analytics.totalWrongReasons}건</span></div>
        {analytics.totalWrongReasons ? <>
          <div className="wrong-analysis-highlight">
            <article>
              <small>평균 시간 사용</small>
              <strong>{analytics.averageTimeRatio?.toFixed(0) ?? "—"}%</strong>
              <span>제한 시간 대비 사용 비율</span>
            </article>
            <article>
              <small>실수·문제 파악 비율</small>
              <strong>{analytics.mistakeAndReadingShare?.toFixed(0) ?? "—"}%</strong>
              <span>{analytics.mistakeAndReadingCount}/{analytics.totalWrongReasons}건</span>
            </article>
            <article className="dominant">
              <small>가장 큰 감점 원인</small>
              <strong>{analytics.dominantWrongReason?.reason ?? "—"}</strong>
              <span>{analytics.dominantWrongReason?.count ?? 0}건 · {analytics.dominantWrongReason?.share.toFixed(0) ?? 0}%</span>
            </article>
          </div>
          <div className="wrong-reason-breakdown">{analytics.wrongReasonBreakdown.map((item) => <div key={item.reason}>
            <span>{item.reason}</span><i><b style={{ width: `${item.share}%` }} /></i><strong>{item.count}건 · {item.share.toFixed(0)}%</strong>
          </div>)}</div>
          <p className="analysis-note">시간 사용률과 오답 사유 비율을 함께 비교합니다. 문항별 배점 정보가 없어 감점 원인은 오답 건수 기준으로 계산합니다.</p>
        </> : <EmptyState message="시험 기록에서 틀린 이유를 입력하면 오답 원인별 비율을 분석합니다" />}
      </section>
      {selectedSubject !== "전체" && <section className="content-card">
        <div className="section-heading"><div><span>TARGET PERFORMANCE</span><h2>목표 대비 성과</h2></div><Target size={19} /></div>
        {selectedGoalScore !== null ? <>
          <div className="goal-analysis-grid">
            <article><small>설정 목표</small><strong>{selectedGoalGrade ? `${selectedGoalGrade.grade}등급(${selectedGoalGrade.gradingSystem}등급제) · ` : ""}{selectedGoalScore}점</strong></article>
            <article><small>최근 목표 차이</small><strong className={(latestGoalGap ?? 0) >= 0 ? "positive" : "negative"}>{latestGoalGap === null ? "—" : `${latestGoalGap > 0 ? "+" : ""}${latestGoalGap}점`}</strong></article>
            <article><small>평균 목표 차이</small><strong className={(averageGoalGap ?? 0) >= 0 ? "positive" : "negative"}>{averageGoalGap === null ? "—" : `${averageGoalGap > 0 ? "+" : ""}${averageGoalGap.toFixed(1)}점`}</strong></article>
            <article><small>목표 달성률</small><strong>{achievementRate === null ? "—" : `${achievementRate.toFixed(0)}%`}<em>{filteredRecords.length ? `${achievedCount}/${filteredRecords.length}회` : ""}</em></strong></article>
          </div>
          {filteredRecords.length > 0 && <details className="analysis-disclosure">
            <summary><strong>회차별 성과 · {filteredRecords.length}회</strong><span className="disclosure-toggle"><span className="when-closed">펼치기</span><span className="when-open">접기</span></span></summary>
            <div className="goal-history-list">{filteredRecords.map((record) => <div key={record.id}><small>{formatDate(record.date)}</small><i><b style={{ width: `${(record.score / selectedMaxScore) * 100}%` }} /><em style={{ left: `${(selectedGoalScore / selectedMaxScore) * 100}%` }} /></i><strong>{record.score}점</strong><span className={record.score >= selectedGoalScore ? "achieved" : "missed"}>{record.score >= selectedGoalScore ? "달성" : `${selectedGoalScore - record.score}점 부족`}</span></div>)}</div>
          </details>}
          {goalInsight && <p className="analysis-note target-note">{goalInsight}</p>}
        </> : <div className="goal-analysis-empty"><Target size={20} /><p>{selectedSubject} 목표를 설정하면 점수 차이와 달성률을 분석합니다.</p><Link href="/goals">목표 설정하기</Link></div>}
      </section>}
      {selectedSubject === "전체" && <section className="content-card analysis-half">
        <div className="section-heading"><div><span>SUBJECT COMPARISON</span><h2>과목별 점수 · 시간 비교</h2></div><span className="count-badge">{subjectsByScore.length}과목</span></div>
        {subjectsByScore.length ? <><div className="subject-score-bars">{subjectsByScore.map((subject) => <div key={subject.subject}><span>{subject.scoreRank}위 {subject.subject}</span><i><b style={{ width: `${subject.averageScore}%` }} /></i><strong>{subject.rawAverageScore.toFixed(1)}/{subject.maxScore}</strong></div>)}</div><div className="subject-analysis-list">{subjectsByScore.map((subject) => <article key={subject.subject}><div><strong>{subject.subject}</strong><small>{subject.count}회 · 최고 {subject.bestScore}/{subject.maxScore}점{subject.latestGrade ? ` · 최근 ${subject.latestGrade}등급` : ""}</small></div><span><strong>전체 {subject.averageScore.toFixed(1)}% · 최근 {subject.recentCount}회 {subject.recentAverageScore.toFixed(1)}%</strong><small>원점수 평균 {subject.rawAverageScore.toFixed(1)} · 최근 {subject.recentRawAverageScore.toFixed(1)}점</small></span></article>)}</div></> : <EmptyState message="과목이 포함된 기록이 필요합니다" />}
      </section>}
      {selectedSubject === "전체" && <section className="content-card analysis-half">
        <div className="section-heading"><div><span>EXAM SHARE</span><h2>과목별 시험 횟수</h2></div><span className="count-badge">총 {overallRecords.length}회</span></div>
        {pieSlices.length ? <div className="exam-pie-layout">
          <div className="exam-pie" style={{ background: pieGradient }} role="img" aria-label={pieSlices.map((slice) => `${slice.subject} ${slice.count}회 ${slice.frequencyShare.toFixed(0)}퍼센트`).join(", ")} />
          <div className="exam-pie-legend">{pieSlices.map((slice) => <div key={slice.subject}><i style={{ background: slice.color }} /><span><strong>{slice.subject}</strong><small>{slice.count}회 · {slice.frequencyShare.toFixed(0)}%</small></span></div>)}</div>
        </div> : <EmptyState message="시험 기록을 추가하면 과목별 응시 비율을 확인할 수 있습니다" />}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>SCORE DISTRIBUTION</span><h2>전 과목 점수 분포</h2></div><span className="count-badge">25% · 중앙값 · 75%</span></div>
        {boxPlotSubjects.length ? <>
          <div className="box-plot-axis"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div>
          <div className="box-plot-list">{boxPlotSubjects.map((item) => <article key={item.subject}>
            <strong>{item.subject}</strong>
            <div className="box-plot-track">
              <i className="box-whisker" style={{ left: `${item.minimum}%`, width: `${item.maximum - item.minimum}%` }} />
              <i className="box-cap minimum" style={{ left: `${item.minimum}%` }} />
              <i className="box-cap maximum" style={{ left: `${item.maximum}%` }} />
              <i className="box-range" style={{ left: `${item.firstQuartile}%`, width: `${Math.max(.8, item.thirdQuartile - item.firstQuartile)}%` }} />
              <i className="box-median" style={{ left: `${item.median}%` }} />
              {item.scores.map((score, index) => <i className="box-score-dot" key={score.id} title={`${score.title} · ${score.rawScore}점 · 만점 비율 ${score.normalizedScore.toFixed(1)}%`} style={{ left: `${score.normalizedScore}%`, top: `${8 + (index % 3) * 11}px` }}><span>{score.rawScore}</span></i>)}
            </div>
            <small>25% {item.firstQuartile.toFixed(1)} · 중앙 {item.median.toFixed(1)} · 75% {item.thirdQuartile.toFixed(1)}</small>
          </article>)}</div>
          <div className="box-plot-legend"><span><i className="dot" />개별 시험</span><span><i className="range" />25~75% 구간</span><span><i className="median" />중앙값</span></div>
          <p className="analysis-note">과목별 만점이 달라 점수를 100점 비율로 환산했습니다. 상자의 왼쪽은 25백분위, 오른쪽은 75백분위입니다.</p>
        </> : <EmptyState message="과목별 기록을 추가하면 점수 분포를 비교할 수 있습니다" />}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>SMALL MULTIPLES</span><h2>과목별 점수 추이 비교</h2></div><span className="count-badge">과목별 전체 기록</span></div>
        {subjectTrendMultiples.length ? <div className="small-multiple-grid">{subjectTrendMultiples.map((item) => <article key={item.subject}>
          <div className="small-multiple-heading"><span><strong>{item.subject}</strong><small>{item.points.length}회 기록</small></span><span><strong>{item.latestScore?.toFixed(1)}%</strong>{item.change !== null && <small className={item.change >= 0 ? "up" : "down"}>{item.change > 0 ? "+" : ""}{item.change.toFixed(1)}</small>}</span></div>
          <div className="stock-trend-scroll" tabIndex={0} role="region" aria-label={`${item.subject} 전체 회차 점수 추이`}><div style={{ minWidth: Math.ceil(item.points.length / 10) * 40 + 70 }}>
          <div className="small-multiple-chart"><span className="top">100</span><span className="middle">50</span><span className="bottom">0</span><svg viewBox="0 0 100 60" preserveAspectRatio="none" role="img" aria-label={`${item.subject} 시험별 점수 추이`}>
            {[0, 25, 50, 75, 100].map((level) => <line className="small-multiple-gridline" key={level} x1="5" y1={56 - level * .52} x2="95" y2={56 - level * .52} />)}
            {item.points.length > 1 && <polyline className="small-multiple-line" style={{ stroke: item.color }} points={item.points.map((point) => `${point.x},${56 - point.score * .52}`).join(" ")} />}
            {item.points.map((point) => <path className="small-multiple-point" style={{ stroke: item.color }} key={point.record.id} d={`M ${point.x} ${56 - point.score * .52} h .001`}><title>{`${point.record.title} · ${point.record.score}점 · 만점 비율 ${point.score.toFixed(1)}%`}</title></path>)}
          </svg></div>
          <div className="small-multiple-exams">{item.points.map((point, index) => isTrendTick(index, item.points.length) && <small key={point.record.id} style={{ left: `${point.x}%` }}>{index + 1}회</small>)}</div>
          </div></div>
        </article>)}</div> : <EmptyState message="과목별 시험 기록을 추가하면 추이를 한눈에 비교할 수 있습니다" />}
        {subjectTrendMultiples.length > 0 && <p className="analysis-note">모든 그래프는 같은 0~100% 축을 사용합니다. 가로축은 과목별 시험 순서이며 10회 간격으로 표시합니다. 과목을 선택하면 점수와 등급 추이를 함께 볼 수 있습니다.</p>}
      </section>}
      {selectedSubject === "전체" && <section className="content-card">
        <div className="section-heading"><div><span>TARGET OVERVIEW</span><h2>과목별 목표 대비 점수</h2></div><Target size={19} /></div>
        {goalComparisons.length ? <div className="goal-overview-list">{goalComparisons.map((item) => <article key={item.subject}>
          <div className="goal-overview-heading"><span><strong>{item.subject}</strong><small>목표 {item.goalGrade ? `${item.goalGrade.grade}등급 · ` : ""}{item.goalScore}/{item.maxScore}점</small></span><em className={(item.achievementRate ?? 0) >= 50 ? "positive" : "negative"}>{item.achievementRate === null ? "기록 없음" : `달성률 ${item.achievementRate.toFixed(0)}%`}</em></div>
          <div className="goal-overview-metrics"><span><small>최근 점수</small><strong>{item.latestScore === null ? "—" : `${item.latestScore}점`}</strong></span><span><small>평균 점수</small><strong>{item.averageScore === null ? "—" : `${item.averageScore.toFixed(1)}점`}</strong></span><span><small>평균 목표 차이</small><strong className={(item.averageGap ?? 0) >= 0 ? "positive" : "negative"}>{item.averageGap === null ? "—" : `${item.averageGap > 0 ? "+" : ""}${item.averageGap.toFixed(1)}점`}</strong></span></div>
          <div className="goal-overview-progress"><i><b style={{ width: `${item.achievementRate ?? 0}%` }} /></i><small>{item.recordCount ? `${item.achievedCount}/${item.recordCount}회 목표 달성` : "시험 기록을 추가하면 분석됩니다"}</small></div>
        </article>)}</div> : <div className="goal-analysis-empty"><Target size={20} /><p>과목별 목표를 설정하면 점수 데이터를 비교합니다.</p><Link href="/goals">목표 설정하기</Link></div>}
      </section>}
      {selectedSubject === "전체" && <section className="content-card analysis-half">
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
      {selectedSubject === "전체" && <section className="content-card analysis-half">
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
      {selectedSubject === "국어" && <section className="content-card analysis-third">
        <div className="section-heading"><div><span>KOREAN SECTION RADAR</span><h2>국어 영역별 평균 레이더</h2></div><span className="count-badge">선택 24 · 독서 38 · 문학 38</span></div>
        {koreanSectionRecordCount > 0 ? <div className="radar-chart">
          <svg viewBox="0 0 100 100" role="img" aria-label="국어 선택과목, 독서, 문학 영역별 평균 점수 레이더 차트">
            {[20, 40, 60, 80, 100].map((level) => <polygon className="radar-grid" key={level} points={koreanSectionStats.map((_, index) => { const point = koreanRadarPoint(index, level); return `${point.x},${point.y}`; }).join(" ")} />)}
            {koreanSectionStats.map((section, index) => { const edge = koreanRadarPoint(index, 100); return <line className="radar-axis" key={section.subject} x1="50" y1="50" x2={edge.x} y2={edge.y} />; })}
            <polygon className="radar-data" points={koreanRadarPolygon} />
            {koreanSectionStats.map((section, index) => { const point = koreanRadarPoint(index, section.normalizedScore); return <circle className="radar-point" key={section.subject} cx={point.x} cy={point.y} r="1.25"><title>{section.subject} 평균 {section.averageScore === null ? "기록 없음" : `${section.averageScore.toFixed(1)}/${section.maxScore}점`}</title></circle>; })}
            {koreanSectionStats.map((section, index) => { const label = koreanRadarPoint(index, 100, 42); const anchor = label.x > 53 ? "start" : label.x < 47 ? "end" : "middle"; return <text className="radar-label" key={section.subject} x={label.x} y={label.y} textAnchor={anchor} dominantBaseline="middle">{section.subject.replace("국어 ", "")}</text>; })}
          </svg>
          <div className="radar-values">{koreanSectionStats.map((section) => <span key={section.subject}><i />{section.subject.replace("국어 ", "")}<strong>{section.averageScore === null ? "기록 없음" : `${section.averageScore.toFixed(1)}/${section.maxScore}`}</strong></span>)}</div>
          <p>영역별 원점수는 그대로 표시하고, 레이더 위치는 각 영역 만점 비율로 비교합니다.</p>
        </div> : <EmptyState message="국어 선택과목·독서·문학 중 한 영역 이상 기록하면 레이더를 확인할 수 있습니다" />}
      </section>}
      {selectedSubject === "국어" && <KoreanCategoryRadar title="국어 독서 카테고리" subject={KOREAN_READING_SET_SUBJECT} categories={KOREAN_READING_CATEGORIES} records={records} />}
      {selectedSubject === "국어" && <KoreanCategoryRadar title="국어 문학 카테고리" subject={KOREAN_LITERATURE_SET_SUBJECT} categories={KOREAN_LITERATURE_CATEGORIES} records={records} />}
      {selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT && <section className="content-card">
        <div className="section-heading"><div><span>MATH MOCK COMPARISON</span><h2>수학 공통 · 선택 비교</h2></div><span className="count-badge">공통 74 · 선택 26</span></div>
        {mathMockRecordCount > 0 ? <div className="math-mock-comparison">
          {mathMockStats.map((section) => <article key={section.subject}>
            <div className="math-mock-heading"><span><strong>{section.subject.replace("수학 ", "").replace(" 모의고사", "")}</strong><small>{section.count}회 기록</small></span><em>{section.averageScore === null ? "기록 없음" : `${section.normalizedScore.toFixed(1)}%`}</em></div>
            <div className="math-mock-bar" aria-label={`${section.subject} 평균 만점 비율 ${section.normalizedScore.toFixed(1)}%`}><i style={{ width: `${section.normalizedScore}%` }} /></div>
            <div className="math-mock-values"><span><small>원점수 평균</small><strong>{section.averageScore === null ? "—" : `${section.averageScore.toFixed(1)}/${section.maxScore}`}</strong></span><span><small>최근 점수</small><strong>{section.latestScore === null ? "—" : `${section.latestScore}/${section.maxScore}`}</strong></span></div>
          </article>)}
          <p>서로 다른 만점을 공정하게 비교하도록 막대와 상단 분석은 100점 비율로 환산하고, 실제 원점수도 함께 표시합니다.</p>
        </div> : <EmptyState message="수학 공통 또는 선택 모의고사 기록을 추가하면 서로 비교할 수 있습니다" />}
      </section>}
      {selectedSubject !== "전체" && <section className="content-card analysis-half">
        <div className="section-heading"><div><span>HEATMAP</span><h2>풀이 시간 대비 점수</h2></div><span className="count-badge">전체 {filteredRecords.length}회</span></div>
        {filteredRecords.length ? <>
          <div className="heatmap-range-summary">
            <span>표시 점수 범위<strong>{formatHeatmapScore(heatmap.minimumScore)}~{formatHeatmapScore(heatmap.maximumScore)}점</strong></span>
            <span>표시 시간 범위<strong>{formatHeatmapTime(heatmap.minimumTime)}~{formatHeatmapTime(heatmap.maximumTime)}분</strong></span>
            <span>세로 한 칸<strong>약 {formatHeatmapScore(heatmap.scoreBandSize)}점</strong></span>
            <span>가로 한 칸<strong>약 {formatHeatmapTime(heatmap.timeBandSize)}분</strong></span>
          </div>
          <div className="heatmap-chart" role="img" aria-label={`${selectedSubject} 풀이 시간과 점수 기록 밀도 히트맵`}>
            <span className="heatmap-axis-title heatmap-score-title">점수</span>
            <div className="heatmap-y-axis" style={{ gridTemplateRows: `repeat(${heatmap.rows}, 1fr)` }}>
              {Array.from({ length: heatmap.rows }, (_, row) => {
                const scoreHigh = heatmap.maximumScore - heatmap.scoreBandSize * row;
                const scoreLow = scoreHigh - heatmap.scoreBandSize;
                return <span key={row}>{formatHeatmapScore(scoreLow)}–{formatHeatmapScore(scoreHigh)}</span>;
              })}
            </div>
            <div className="heatmap-grid" style={{ gridTemplateColumns: `repeat(${heatmap.columns}, 1fr)`, gridTemplateRows: `repeat(${heatmap.rows}, 1fr)` }}>
              {heatmap.counts.map((count, index) => {
                const row = Math.floor(index / heatmap.columns);
                const column = index % heatmap.columns;
                const scoreHigh = heatmap.maximumScore - heatmap.scoreBandSize * row;
                const scoreLow = scoreHigh - heatmap.scoreBandSize;
                const timeLow = heatmap.minimumTime + heatmap.timeBandSize * column;
                const timeHigh = timeLow + heatmap.timeBandSize;
                const opacity = count ? .14 + (count / heatmap.maximumCount) * .86 : 0;
                const recordedScores = [...new Set(heatmap.scoresByCell[index])].sort((first, second) => second - first);
                const detail = `${formatHeatmapTime(timeLow)}~${formatHeatmapTime(timeHigh)}분 · ${formatHeatmapScore(scoreLow)}~${formatHeatmapScore(scoreHigh)}점: ${count}회${recordedScores.length ? ` · 실제 ${recordedScores.map(formatHeatmapScore).join(", ")}점` : ""}`;
                return <i key={index} aria-label={detail} title={detail} style={{ backgroundColor: count ? `rgba(57, 118, 197, ${opacity})` : undefined }}>{count > 0 && <b>{recordedScores.length === 1 ? formatHeatmapScore(recordedScores[0]) : `${count}회`}</b>}</i>;
              })}
            </div>
            <div className="heatmap-x-axis"><span>{formatHeatmapTime(heatmap.minimumTime)}분</span><span>{formatHeatmapTime((heatmap.minimumTime + heatmap.maximumTime) / 2)}분</span><span>{formatHeatmapTime(heatmap.maximumTime)}분</span></div>
            <span className="heatmap-axis-title heatmap-time-title">풀이 시간</span>
          </div>
          <div className="heatmap-legend"><span>셀 숫자: 실제 점수 또는 기록 수</span><i /><span>밀도 높음</span></div>
        </> : <EmptyState message="기록을 추가하면 시간과 점수 분포를 확인할 수 있습니다" />}
      </section>}
      {selectedSubject !== "전체" && <section className="content-card analysis-half">
        <div className="section-heading"><div><span>CONSISTENCY</span><h2>점수·등급 추이 · 일관성</h2></div><div className="consistency"><small>표준편차</small><strong>{analytics.standardDeviation === null ? "—" : `${analytics.standardDeviation.toFixed(1)}점`}</strong></div></div>
        {trendRecords.length ? <div className="stock-trend">
          <div className="stock-quote"><span>최근 점수<strong>{formatDisplayedScore(trendScores.at(-1)!)}점</strong></span>{latestChange !== null && <em className={latestChange >= 0 ? "up" : "down"}>{latestChange > 0 ? "+" : ""}{latestChange.toFixed(selectedSubject === MATH_MOCK_ANALYSIS_SUBJECT ? 1 : 0)}점</em>}{latestGrade !== null && <span className="stock-latest-grade">최근 등급 · {latestRecord!.gradingSystem ?? 9}등급제<strong>{latestGrade}등급</strong></span>}</div>
          <div className="stock-trend-scroll" tabIndex={0} role="region" aria-label="전체 회차 점수·등급 추이">
            <div style={{ minWidth: Math.ceil(trendRecords.length / 10) * 40 + 70 }}>
              <div className="stock-chart-frame">
                <div className="stock-y-axis">{[trendCeiling, (trendCeiling + trendFloor) / 2, trendFloor].map((score, index) => <span key={score} style={{ top: `${((4 + index * 24) / 58) * 100}%` }}>{score}</span>)}</div>
                {hasTrendGrades && <div className="stock-grade-axis">{Array.from({ length: trendGradeMaximum }, (_, index) => <span key={index} style={{ top: `${((4 + (index / (trendGradeMaximum - 1)) * 48) / 58) * 100}%` }}>{index + 1}등급</span>)}</div>}
                <svg viewBox="0 0 100 58" preserveAspectRatio="none" role="img" aria-label={`${selectedSubject} 전체 ${trendRecords.length}회 점수${hasTrendGrades ? "·등급" : ""} 추이`}>
                  <defs><linearGradient id="trendAreaGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b34f4f" stopOpacity=".18" /><stop offset="1" stopColor="#b34f4f" stopOpacity=".02" /></linearGradient></defs>
                  <path className="stock-area" d={trendArea} />
                  {goalLineY !== null && <line className="stock-target" x1="4" y1={goalLineY} x2="96" y2={goalLineY} />}
                  {trendCoordinates.length > 1 && <path className="stock-line" d={`M ${trendLine}`} />}
                  {trendCoordinates.map((point) => <path className="stock-trend-point" key={point.record.id} d={`M ${point.x} ${point.y} h .001`}><title>{`${point.record.title} · ${point.record.date} · ${formatDisplayedScore(point.record.score)}점`}</title></path>)}
                  {trendCoordinates.length === 1 && <><path className="stock-point-ring" d={`M ${trendCoordinates[0].x} ${trendCoordinates[0].y} h .001`} /><path className="stock-line-single" d={`M ${trendCoordinates[0].x} ${trendCoordinates[0].y} h .001`} /></>}
                  {trendCoordinates.length > 0 && <><line className="stock-latest-guide" x1={trendCoordinates.at(-1)!.x} y1={trendCoordinates.at(-1)!.y} x2={trendCoordinates.at(-1)!.x} y2="54" /><path className="stock-point-ring" d={`M ${trendCoordinates.at(-1)!.x} ${trendCoordinates.at(-1)!.y} h .001`} /><path className="stock-latest-point" d={`M ${trendCoordinates.at(-1)!.x} ${trendCoordinates.at(-1)!.y} h .001`}><title>{`${trendCoordinates.at(-1)!.record.date} · ${formatDisplayedScore(trendCoordinates.at(-1)!.record.score)}점`}</title></path></>}
                  {hasTrendGrades && <path className="stock-grade-line" d={trendGradeLine} />}
                  {trendCoordinates.filter((point) => point.gradeY !== null).map((point) => <path className="stock-grade-point" key={point.record.id} d={`M ${point.x} ${point.gradeY} h .001`}><title>{`${point.record.title} · ${point.record.date} · ${point.record.grade}등급 · ${point.record.gradingSystem ?? 9}등급제`}</title></path>)}
                </svg>
              </div>
              <div className="stock-x-axis">{trendTicks.map((point) => <span key={point.record.id} style={{ left: `${point.x}%` }}>{point.round}회</span>)}</div>
            </div>
          </div>
          <div className="stock-legend"><span><i className="score" />점수 · 왼쪽 축</span>{hasTrendGrades && <span><i className="grade" />등급 · 오른쪽 축</span>}{selectedGoalScore !== null && <span><i className="target" />목표 {selectedGoalScore}점</span>}</div>
          <p className="analysis-note">전체 {trendRecords.length}회 기록을 이어서 표시합니다. 회차는 10회 간격으로 표시합니다.{hasTrendGrades && " 등급은 1등급이 위쪽이며, 미입력 구간이나 등급제가 바뀌면 선을 끊어 표시합니다."}</p>
          <details className="analysis-disclosure">
            <summary>회차별 점수·등급·등수 보기</summary>
            <div className="stock-trend-scroll" tabIndex={0} role="region" aria-label="전체 회차별 성적표">
              <table className="stock-exam-results">
                <thead><tr><th scope="col">회차</th><th scope="col">시험</th><th scope="col">점수</th><th scope="col">등급·등수</th></tr></thead>
                <tbody>{trendRecords.map((record, index) => <tr key={record.id}>
                  <th scope="row">{index + 1}회</th><td>{record.date}<br />{record.title}</td><td>{formatDisplayedScore(record.score)}점</td>
                  <td>{record.resultType !== "none" && record.rank && record.resultType !== "grade" ? `${record.rank}등` : getRecordGrade(record) !== null ? `${record.grade}등급 · ${record.gradingSystem ?? 9}등급제` : "—"}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </details>
        </div> : <EmptyState message="점수 기록이 필요합니다" />}
        <p className="analysis-note">{analytics.consistencyLabel}</p>
        {questionDeviation && <div className="question-deviation"><span>문제 수로 환산하면</span><strong>평균에서 {questionDeviation.rangeLabel} 정도 변동</strong><small>표준편차를 문제 배점으로 환산한 참고값 · {questionDeviation.basis}</small></div>}
      </section>}
      {selectedSubject !== "전체" && <details className="content-card analysis-disclosure">
        <summary className="section-heading"><div><span>SCORE COMPARISON</span><h2>예상 vs. 실제 점수</h2><small>총 {guessingRecords.length}회</small></div><span className="disclosure-toggle"><span className="when-closed">펼치기</span><span className="when-open">접기</span></span></summary>
        <p className="analysis-note">예상(찍기 운 제외)은 실제(찍기 운 포함)에서 찍어서 맞은 점수를 뺀 값입니다. 각 시험의 원점수로 표시합니다.</p>
        {guessingRecords.length ? <div className="goal-overview-list">{guessingRecords.map((record) => {
          const expectedScore = getExpectedScore(record);
          const maxScore = record.maxScore ?? getSubjectMaxScore(record.subject);
          return <article key={record.id}>
            <div className="goal-overview-heading"><span><strong>{record.title}</strong><small>{record.date} · {record.subject} · {maxScore}점 만점</small></span></div>
            <div className="goal-overview-metrics">
              <span><small>예상 (찍기 운 제외)</small><strong>{expectedScore === null ? "미입력" : `${Number(expectedScore.toFixed(2))}점`}</strong></span>
              <span><small>실제 (찍기 운 포함)</small><strong>{record.score}점</strong></span>
              <span><small>찍어서 맞은 점수</small><strong>{expectedScore === null ? "미입력" : `${record.guessedScore}점`}</strong></span>
            </div>
          </article>;
        })}</div> : <EmptyState message="시험 기록을 추가하면 예상 점수와 실제 점수를 비교할 수 있습니다" />}
        <p className="analysis-note">찍어서 맞은 문제가 없으면 0점을 입력하세요. <Link href="/records/list">저장된 기록에서 입력·수정하기</Link></p>
      </details>}
    </div>
  );
}
