export type ExamRecord = {
  id: string;
  title: string;
  subject?: string;
  gradingSystem?: 5 | 9;
  grade?: number;
  date: string;
  score: number;
  usedMinutes: number;
  totalMinutes: number;
};

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

function standardDeviation(values: number[]) {
  if (values.length < 2) return null;
  const mean = average(values);
  return Math.sqrt(average(values.map((value) => (value - mean) ** 2)));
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
  const subjectStats = Object.entries(subjectGroups).map(([subject, items]) => ({
    subject,
    count: items.length,
    averageScore: average(items.map((item) => item.score)),
    averageTimeRatio: average(items.map((item) => (item.usedMinutes / item.totalMinutes) * 100)),
    bestScore: Math.max(...items.map((item) => item.score)),
    latestGrade: items[0].grade ?? null,
    gradingSystem: items[0].gradingSystem ?? null,
  })).sort((first, second) => second.averageScore - first.averageScore);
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
