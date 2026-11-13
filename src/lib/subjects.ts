export const SUBJECTS_BY_GRADING_SYSTEM = {
  5: ["국어", "수학", "영어", "한국사", "통합사회", "통합과학", "기타"],
  9: ["국어", "국어 선택과목", "국어 독서", "국어 문학", "국어 독서 1세트", "국어 문학 1세트", "수학", "수학 공통 모의고사", "수학 선택 모의고사", "수학 하프 모의고사", "영어", "영어 하프 모의고사", "영어 리스닝 제외", "한국사", "선택과목Ⅰ", "선택과목Ⅱ", "제2외국어/한문", "기타"],
} as const;

export const KOREAN_SECTION_SUBJECTS = ["국어 선택과목", "국어 독서", "국어 문학"] as const;
export const KOREAN_READING_SET_SUBJECT = "국어 독서 1세트";
export const KOREAN_LITERATURE_SET_SUBJECT = "국어 문학 1세트";
export const KOREAN_READING_CATEGORIES = ["독서론", "인문", "과학", "법", "경제", "기술", "예술"] as const;
export const KOREAN_READING_MAX_SCORES = [7, 9, 13] as const;
export const KOREAN_LITERATURE_CATEGORIES = ["고전소설", "고전시가", "현대소설", "현대시"] as const;
export const KOREAN_SET_SUBJECTS = [KOREAN_READING_SET_SUBJECT, KOREAN_LITERATURE_SET_SUBJECT] as const;
export const MATH_COMMON_MOCK_SUBJECT = "수학 공통 모의고사";
export const MATH_ELECTIVE_MOCK_SUBJECT = "수학 선택 모의고사";
export const MATH_MOCK_ANALYSIS_SUBJECT = "수학 모의고사";
export const MATH_MOCK_SUBJECTS = [MATH_COMMON_MOCK_SUBJECT, MATH_ELECTIVE_MOCK_SUBJECT] as const;
export const ENGLISH_HALF_MOCK_SUBJECT = "영어 하프 모의고사";
export const ENGLISH_READING_SUBJECT = "영어 리스닝 제외";
export const SCORE_ONLY_SUBJECTS = [
  "국어 선택과목",
  ...KOREAN_SET_SUBJECTS,
  ...MATH_MOCK_SUBJECTS,
  ENGLISH_HALF_MOCK_SUBJECT,
  ENGLISH_READING_SUBJECT,
] as const;
export const isScoreOnlySubject = (subject: string) =>
  SCORE_ONLY_SUBJECTS.includes(subject as (typeof SCORE_ONLY_SUBJECTS)[number]);
export const getKoreanSetCategories = (subject: string): readonly string[] => {
  if (subject === KOREAN_READING_SET_SUBJECT) return KOREAN_READING_CATEGORIES;
  if (subject === KOREAN_LITERATURE_SET_SUBJECT) return KOREAN_LITERATURE_CATEGORIES;
  return [];
};
export const OVERALL_COMPARISON_SUBJECTS = ["기타", "국어", "영어", "수학", "선택과목Ⅰ", "선택과목Ⅱ", "한국사"] as const;

export const isOverallComparisonSubject = (subject?: string) =>
  OVERALL_COMPARISON_SUBJECTS.includes(subject as (typeof OVERALL_COMPARISON_SUBJECTS)[number]);

export const SUBJECT_TIMES: Record<string, number> = {
  국어: 80,
  "국어 선택과목": 20,
  "국어 독서": 30,
  "국어 문학": 30,
  [KOREAN_READING_SET_SUBJECT]: 15,
  [KOREAN_LITERATURE_SET_SUBJECT]: 15,
  수학: 100,
  [MATH_COMMON_MOCK_SUBJECT]: 70,
  [MATH_ELECTIVE_MOCK_SUBJECT]: 30,
  "수학 하프 모의고사": 50,
  영어: 70,
  [ENGLISH_HALF_MOCK_SUBJECT]: 25,
  [ENGLISH_READING_SUBJECT]: 45,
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
  if (subject === "국어 선택과목") return 24;
  if (subject === "국어 독서" || subject === "국어 문학") return 38;
  if (subject === KOREAN_READING_SET_SUBJECT) return 13;
  if (subject === KOREAN_LITERATURE_SET_SUBJECT) return 15;
  if (subject === MATH_COMMON_MOCK_SUBJECT) return 74;
  if (subject === MATH_ELECTIVE_MOCK_SUBJECT) return 26;
  if (subject === "수학 하프 모의고사") return 40;
  if (subject === ENGLISH_HALF_MOCK_SUBJECT) return 33;
  if (subject === ENGLISH_READING_SUBJECT) return 63;
  if (["한국사", "사회탐구", "과학탐구", "선택과목Ⅰ", "선택과목Ⅱ"].includes(subject ?? "")) return 50;
  return 100;
};

export const normalizeSubjectScore = (score: number, subject?: string, maxScore?: number) =>
  (score / (maxScore ?? getSubjectMaxScore(subject))) * 100;
