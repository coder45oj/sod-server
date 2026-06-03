import GradeRule from "../grade/model";

export interface GradeResult {
  grade: string;
  remark: string;
}

export const defaultGradeRules = [
  { min: 70, max: 100, grade: "A", remark: "Excellent" },
  { min: 60, max: 69, grade: "B", remark: "Very Good" },
  { min: 50, max: 59, grade: "C", remark: "Good" },
  { min: 45, max: 49, grade: "D", remark: "Pass" },
  { min: 0, max: 44, grade: "F", remark: "Fail" },
];

export const loadGradeRules = async (): Promise<typeof defaultGradeRules> => {
  const rules = await GradeRule.find().sort({ min: 1 }).lean();
  if (rules.length === 0) return defaultGradeRules;
  return rules.map((r) => ({ min: r.min, max: r.max, grade: r.grade, remark: r.remark }));
};

export const calculateGrade = (
  score: number,
  rules: { min: number; max: number; grade: string; remark: string }[] = defaultGradeRules,
): GradeResult => {
  const normalizedScore = Math.max(0, Math.min(100, Number(score) || 0));
  const found = rules.find(
    (rule) => normalizedScore >= rule.min && normalizedScore <= rule.max,
  );
  return found ?? rules[rules.length - 1];
};

export const calculateRemark = (
  score: number,
  rules: { min: number; max: number; grade: string; remark: string }[] = defaultGradeRules,
): string => {
  return calculateGrade(score, rules).remark;
};

export const calculateTotal = (scores: number[]): number =>
  scores.reduce((total, score) => total + (Number(score) || 0), 0);

export const calculateAverage = (scores: number[]): number => {
  if (!scores.length) return 0;
  return Number((calculateTotal(scores) / scores.length).toFixed(2));
};
