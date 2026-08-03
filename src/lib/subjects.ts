export const SUBJECTS_BY_GRADING_SYSTEM = {
  5: ["국어", "수학", "영어", "한국사", "통합사회", "통합과학", "기타"],
  9: ["국어", "수학", "수학 하프 모의고사", "영어", "한국사", "선택과목Ⅰ", "선택과목Ⅱ", "제2외국어/한문", "기타"],
} as const;

export const SUBJECT_TIMES: Record<string, number> = {
  국어: 80,
  수학: 100,
  "수학 하프 모의고사": 50,
  영어: 70,
  한국사: 30,
  통합사회: 30,
  통합과학: 30,
  사회탐구: 30,
  과학탐구: 30,
  "선택과목Ⅰ": 30,
  "선택과목Ⅱ": 30,
  "제2외국어/한문": 40,
  기타: 50,
};

export const getSubjectMaxScore = (subject?: string) => {
  if (subject === "수학 하프 모의고사") return 40;
  if (["사회탐구", "과학탐구", "선택과목Ⅰ", "선택과목Ⅱ"].includes(subject ?? "")) return 50;
  return 100;
};

export const normalizeSubjectScore = (score: number, subject?: string) =>
  (score / getSubjectMaxScore(subject)) * 100;
