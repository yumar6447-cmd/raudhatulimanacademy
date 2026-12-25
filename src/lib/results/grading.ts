export interface GradeBand {
  min: number;
  grade: string;
  remark: string;
}

export const DEFAULT_GRADE_SCALE: GradeBand[] = [
  { min: 70, grade: "A", remark: "Excellent" },
  { min: 60, grade: "B", remark: "Very Good" },
  { min: 50, grade: "C", remark: "Good" },
  { min: 45, grade: "D", remark: "Fair" },
  { min: 40, grade: "E", remark: "Pass" },
  { min: 0, grade: "F", remark: "Fail" },
];

export function computeResultTotalAndGrade(
  scores: { ca1: number; ca2: number; exam: number },
  gradeScale: GradeBand[] = DEFAULT_GRADE_SCALE
): { total: number; grade: string; remark: string } {
  const total = Math.min(
    100,
    Math.max(
      0,
      Number(scores.ca1 || 0) + Number(scores.ca2 || 0) + Number(scores.exam || 0)
    )
  );

  const sorted = [...gradeScale].sort((a, b) => b.min - a.min);
  const match = sorted.find((band) => total >= band.min) ?? {
    grade: "F",
    remark: "Fail",
  };

  return {
    total: Number(total.toFixed(2)),
    grade: match.grade,
    remark: match.remark,
  };
}
