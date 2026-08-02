import { calculateAnalytics, ExamRecord } from "@/lib/analytics";

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const signed = (value: number) => `${value > 0 ? "+" : ""}${value.toFixed(1)}`;

export function createRuleBasedFeedback(records: ExamRecord[], goalScore: number | null) {
  if (!records.length) return null;

  const recent = records.slice(0, 3);
  const previous = records.slice(3, 6);
  const latest = records[0];
  const recentAverage = average(recent.map((record) => record.score));
  const previousAverage = previous.length ? average(previous.map((record) => record.score)) : null;
  const timeRatios = recent.map((record) => (record.usedMinutes / record.totalMinutes) * 100);
  const recentTimeRatio = average(timeRatios);
  const analytics = calculateAnalytics(records);
  const lines: string[] = [];

  lines.push(`[현재 상태] 최근 ${recent.length}회 평균은 ${recentAverage.toFixed(1)}점이고, 최신 시험은 ${latest.score}점입니다.`);

  if (previousAverage !== null) {
    const change = recentAverage - previousAverage;
    lines.push(Math.abs(change) < 2
      ? `[점수 추이] 이전 3회와 차이가 ${Math.abs(change).toFixed(1)}점으로, 성적이 비슷한 수준을 유지하고 있습니다.`
      : change > 0
        ? `[점수 추이] 이전 3회보다 평균이 ${signed(change)}점 상승했습니다. 현재 학습 방향을 유지해도 좋습니다.`
        : `[점수 추이] 이전 3회보다 평균이 ${Math.abs(change).toFixed(1)}점 하락했습니다. 최근 오답 유형을 우선 점검하세요.`);
  } else {
    lines.push("[점수 추이] 4회 이상 기록하면 최근 구간과 이전 구간의 상승·하락을 비교할 수 있습니다.");
  }

  if (recentTimeRatio >= 95) lines.push(`[시간 관리] 최근 평균 시간 사용률이 ${recentTimeRatio.toFixed(0)}%입니다. 마지막 검토 시간을 확보하도록 문제별 제한 시간을 정하세요.`);
  else if (recentTimeRatio <= 70) lines.push(`[시간 관리] 최근 평균 시간 사용률이 ${recentTimeRatio.toFixed(0)}%입니다. 남은 시간을 검산과 어려운 문제 재도전에 활용하세요.`);
  else lines.push(`[시간 관리] 최근 평균 시간 사용률은 ${recentTimeRatio.toFixed(0)}%로 적정 범위입니다.`);

  if (analytics.standardDeviation !== null) {
    lines.push(analytics.standardDeviation <= 5
      ? `[일관성] 점수 표준편차가 ${analytics.standardDeviation.toFixed(1)}점으로 안정적입니다.`
      : analytics.standardDeviation <= 10
        ? `[일관성] 점수 표준편차가 ${analytics.standardDeviation.toFixed(1)}점입니다. 시험별 약점 단원을 기록하면 변동 원인을 찾기 쉽습니다.`
        : `[일관성] 점수 표준편차가 ${analytics.standardDeviation.toFixed(1)}점으로 큽니다. 가장 낮은 점수 시험의 오답과 시간 배분을 먼저 복기하세요.`);
  }

  if (analytics.correlation !== null) {
    if (analytics.correlation >= .45) lines.push(`[시간-점수 관계] 상관계수는 ${analytics.correlation.toFixed(2)}로, 시간을 충분히 쓴 시험에서 점수가 높은 경향이 있습니다.`);
    else if (analytics.correlation <= -.45) lines.push(`[시간-점수 관계] 상관계수는 ${analytics.correlation.toFixed(2)}로, 오래 푼 시험에서 오히려 점수가 낮은 경향이 있습니다. 막힌 문제를 넘기는 기준을 정하세요.`);
    else lines.push(`[시간-점수 관계] 상관계수는 ${analytics.correlation.toFixed(2)}로, 풀이 시간과 점수 사이의 뚜렷한 관계는 아직 약합니다.`);
  }

  if (analytics.outliers.length) lines.push(`[이상치] 평소 패턴에서 벗어난 시험이 ${analytics.outliers.length}개 있습니다. 상세 분석에서 해당 시험의 원인을 확인하세요.`);

  if (goalScore !== null) {
    const gap = goalScore - latest.score;
    lines.push(gap <= 0
      ? `[목표] 최신 점수가 목표 ${goalScore}점을 ${Math.abs(gap)}점 초과해 달성했습니다.`
      : `[목표] 목표 ${goalScore}점까지 ${gap}점 남았습니다. 다음 시험에서는 최근 평균보다 ${Math.max(1, Math.ceil(gap / 2))}점 높게 받는 것을 중간 목표로 잡으세요.`);
  }

  return lines.join("\n\n");
}
