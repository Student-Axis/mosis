import { ENGLISH_HALF_MOCK_SUBJECT, ENGLISH_READING_SUBJECT, getSubjectMaxScore, normalizeSubjectScore } from "@/lib/subjects";

export const WRONG_REASONS = [
  "실수",
  "발상",
  "개념",
  "문제 파악/읽기",
  "시간 부족",
  "계산 실수",
  "조건 누락",
  "풀이 전략",
] as const;
export type WrongReason = (typeof WRONG_REASONS)[number];
export type WrongReasonCounts = Record<WrongReason, number>;

export type ExamRecord = {
  id: string;
  title: string;
  subject?: string;
  resultType?: "grade" | "rank" | "none";
  gradingSystem?: 5 | 9;
  grade?: number;
  rank?: number;
  date: string;
  score: number;
  guessedScore?: number;
  maxScore?: number;
  usedMinutes: number;
  totalMinutes: number;
  category?: string;
  wrongReasons?: WrongReasonCounts;
};

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function getExpectedScore(record: Pick<ExamRecord, "score" | "guessedScore">) {
  const guessed = record.guessedScore;
  return typeof guessed === "number" && Number.isFinite(guessed) && guessed >= 0 && guessed <= record.score
    ? record.score - guessed
    : null;
}

function averageIntervalDays(records: ExamRecord[]) {
  const dates = records
    .map((record) => Date.parse(`${record.date}T00:00:00Z`))
    .filter((date) => Number.isFinite(date))
    .sort((first, second) => first - second);
  if (dates.length < 2) return null;
  const intervals = dates.slice(1).map((date, index) => (date - dates[index]) / 86_400_000);
  return average(intervals);
}

function standardDeviation(values: number[]) {
  if (values.length < 2) return null;
  const mean = average(values);
  return Math.sqrt(average(values.map((value) => (value - mean) ** 2)));
}

const QUESTION_POINTS: Record<string, { min: number; max: number; basis: string }> = {
  국어: { min: 2, max: 3, basis: "2·3점 문항 기준" },
  수학: { min: 4, max: 4, basis: "4점 문항 기준" },
  "수학 공통 모의고사": { min: 4, max: 4, basis: "공통 4점 문항 기준" },
  "수학 선택 모의고사": { min: 4, max: 4, basis: "선택 4점 문항 기준" },
  "수학 하프 모의고사": { min: 4, max: 4, basis: "고난도 4점 문항 기준" },
  영어: { min: 2, max: 3, basis: "2·3점 문항 기준" },
  [ENGLISH_HALF_MOCK_SUBJECT]: { min: 2, max: 3, basis: "2·3점 문항 기준" },
  [ENGLISH_READING_SUBJECT]: { min: 2, max: 3, basis: "2·3점 문항 기준" },
  한국사: { min: 2, max: 3, basis: "2·3점 문항 기준" },
  "선택과목Ⅰ": { min: 2, max: 3, basis: "2·3점 문항 기준" },
  "선택과목Ⅱ": { min: 2, max: 3, basis: "2·3점 문항 기준" },
};

export function estimateQuestionDeviation(subject: string, deviation: number | null) {
  const points = QUESTION_POINTS[subject];
  if (!points || deviation === null) return null;
  if (deviation === 0) return { rangeLabel: "문제 차이 거의 없음", basis: points.basis };
  if (deviation < points.min) return { rangeLabel: "약 1문제 이내", basis: points.basis };

  const minimumQuestions = points.min === points.max
    ? Math.max(1, Math.floor(deviation / points.max))
    : Math.max(1, Math.round(deviation / points.max));
  const maximumQuestions = Math.max(minimumQuestions, Math.ceil(deviation / points.min));
  const rangeLabel = minimumQuestions === maximumQuestions
    ? `약 ${minimumQuestions}문제`
    : `약 ${minimumQuestions}~${maximumQuestions}문제`;
  return { rangeLabel, basis: points.basis };
}

function pearson(first: number[], second: number[]) {
  if (first.length < 3 || first.length !== second.length) return null;
  const firstMean = average(first);
  const secondMean = average(second);
  const numerator = first.reduce((sum, value, index) => sum + (value - firstMean) * (second[index] - secondMean), 0);
  const denominator = Math.sqrt(
    first.reduce((sum, value) => sum + (value - firstMean) ** 2, 0) *
    second.reduce((sum, value) => sum + (value - secondMean) ** 2, 0),
  );
  return denominator === 0 ? null : numerator / denominator;
}

export function calculateAnalytics(records: ExamRecord[]) {
  const scores = records.map((record) => record.score);
  const ratios = records.map((record) => (record.usedMinutes / record.totalMinutes) * 100);
  const deviation = standardDeviation(scores);
  const meanScore = records.length ? average(scores) : null;
  const meanRatio = records.length ? average(ratios) : null;
  const recentScores = scores.slice(0, 3);
  const previousScores = scores.slice(3, 6);
  const trendDifference = previousScores.length
    ? average(recentScores) - average(previousScores)
    : null;
  const subjectGroups = records.reduce<Record<string, ExamRecord[]>>((groups, record) => {
    const subject = record.subject ?? "미분류";
    groups[subject] = [...(groups[subject] ?? []), record];
    return groups;
  }, {});
  const subjectCount = Object.keys(subjectGroups).length;
  const expectedShare = subjectCount ? 100 / subjectCount : 0;
  const subjectScoreRanking = Object.entries(subjectGroups)
    .map(([subject, items]) => ({ subject, averageScore: average(items.map((item) => normalizeSubjectScore(item.score, subject, item.maxScore))) }))
    .sort((first, second) => second.averageScore - first.averageScore);
  const subjectAverageBenchmark = subjectScoreRanking.length ? average(subjectScoreRanking.map((item) => item.averageScore)) : null;
  const subjectStats = Object.entries(subjectGroups).map(([subject, items]) => {
    const rawAverageScore = average(items.map((item) => item.score));
    const subjectAverage = average(items.map((item) => normalizeSubjectScore(item.score, subject, item.maxScore)));
    const recentItems = items.slice(0, 5);
    const recentRawAverageScore = average(recentItems.map((item) => item.score));
    const recentAverageScore = average(recentItems.map((item) => normalizeSubjectScore(item.score, subject, item.maxScore)));
    const frequencyShare = (items.length / records.length) * 100;
    const frequencyIndex = expectedShare ? frequencyShare / expectedShare : 1;
    const scoreDifference = subjectAverageBenchmark === null ? 0 : subjectAverage - subjectAverageBenchmark;
    const enoughData = records.length >= 6 && subjectCount >= 2 && items.length >= 2;
    const balanceLabel = !enoughData
      ? "판단 데이터 부족"
      : frequencyIndex >= 1.35 && scoreDifference >= 3
        ? "잘하는 과목 편중 가능"
        : frequencyIndex >= 1.35
          ? "응시 비중 높음"
          : frequencyIndex <= 0.7 && scoreDifference <= -3
            ? "보완 과목 소홀 가능"
            : "균형적인 편";
    return {
      subject,
      count: items.length,
      averageScore: subjectAverage,
      rawAverageScore,
      recentCount: recentItems.length,
      recentAverageScore,
      recentRawAverageScore,
      maxScore: getSubjectMaxScore(subject),
      averageTimeRatio: average(items.map((item) => (item.usedMinutes / item.totalMinutes) * 100)),
      averageIntervalDays: averageIntervalDays(items),
      frequencyShare,
      expectedShare,
      scoreDifference,
      scoreRank: subjectScoreRanking.findIndex((item) => item.subject === subject) + 1,
      balanceLabel,
      bestScore: Math.max(...items.map((item) => item.score)),
      latestGrade: items[0].grade ?? null,
      gradingSystem: items[0].gradingSystem ?? null,
    };
  }).sort((first, second) => second.frequencyShare - first.frequencyShare || second.averageScore - first.averageScore);
  const outliers = deviation && meanScore !== null && meanRatio !== null
    ? records.flatMap((record, index) => {
        const scoreZ = Math.abs((record.score - meanScore) / deviation);
        const ratioDeviation = standardDeviation(ratios);
        const ratioZ = ratioDeviation ? Math.abs((ratios[index] - meanRatio) / ratioDeviation) : 0;
        if (Math.max(scoreZ, ratioZ) < 1.5) return [];
        return [{ ...record, reason: scoreZ >= ratioZ ? "평균 점수에서 크게 벗어남" : "평균 시간 사용률에서 크게 벗어남" }];
      })
    : [];

  const ranges = [
    { label: "0–59", min: 0, max: 59 },
    { label: "60–69", min: 60, max: 69 },
    { label: "70–79", min: 70, max: 79 },
    { label: "80–89", min: 80, max: 89 },
    { label: "90–100", min: 90, max: 100 },
  ];
  const maxCount = Math.max(1, ...ranges.map((range) => scores.filter((score) => score >= range.min && score <= range.max).length));
  const distribution = ranges.map((range) => {
    const count = scores.filter((score) => score >= range.min && score <= range.max).length;
    return { label: range.label, count, percent: (count / maxCount) * 100 };
  });
  const densityBandwidth = Math.max(5, Math.min(15, deviation ?? 10));
  const rawDensity = Array.from({ length: 21 }, (_, index) => {
    const score = index * 5;
    const density = scores.reduce((sum, value) => sum + Math.exp(-0.5 * ((score - value) / densityBandwidth) ** 2), 0);
    return { score, density };
  });
  const maxDensity = Math.max(1, ...rawDensity.map((point) => point.density));
  const scoreDensity = rawDensity.map((point) => ({ score: point.score, percent: (point.density / maxDensity) * 100 }));
  const wrongReasonStats = WRONG_REASONS.map((reason) => ({
    reason,
    count: records.reduce((sum, record) => sum + (record.wrongReasons?.[reason] ?? 0), 0),
  }));
  const totalWrongReasons = wrongReasonStats.reduce((sum, item) => sum + item.count, 0);
  const wrongReasonBreakdown = wrongReasonStats.map((item) => ({
    ...item,
    share: totalWrongReasons ? (item.count / totalWrongReasons) * 100 : 0,
  }));
  const dominantWrongReason = totalWrongReasons
    ? [...wrongReasonBreakdown].sort((first, second) => second.count - first.count)[0]
    : null;
  const mistakeAndReadingCount = wrongReasonStats
    .filter((item) => item.reason === "실수" || item.reason === "문제 파악/읽기")
    .reduce((sum, item) => sum + item.count, 0);

  return {
    averageScore: meanScore,
    bestScore: records.length ? Math.max(...scores) : null,
    averageTimeRatio: meanRatio,
    trendDifference,
    subjectStats,
    latestTimeRatio: records[0] ? Math.round(ratios[0]) : null,
    standardDeviation: deviation,
    correlation: pearson(ratios, scores),
    distribution,
    scoreDensity,
    totalWrongReasons,
    wrongReasonBreakdown,
    dominantWrongReason,
    mistakeAndReadingCount,
    mistakeAndReadingShare: totalWrongReasons ? (mistakeAndReadingCount / totalWrongReasons) * 100 : null,
    outliers,
    consistencyLabel: deviation === null
      ? "일관성 분석에는 2회 이상 기록이 필요합니다."
      : deviation <= 5
        ? "점수 변동이 작아 일관성이 높은 편입니다."
        : deviation <= 10
          ? "점수 변동이 보통 수준입니다."
          : "점수 변동이 커 원인 점검이 필요합니다.",
  };
}

export function formatDate(value: string) {
  const [, month, day] = value.split("-");
  return month && day ? `${Number(month)}/${Number(day)}` : value;
}
