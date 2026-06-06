import StudentResult, { ResultStatus } from "../results/model";
import { AcademicYear } from "../session/model";

interface YearAnalysis {
  yearName: string;
  yearNumber: number;
  averageScore: number;
  totalStudents: number;
  highestScore: number;
  lowestScore: number;
}

interface CenterReport {
  totalStudents: number;
  passedStudents: number;
  failedStudents: number;
  passRate: number;
  averageScore: number;
  bestStudent: any;
  lowestStudent: any;
  yearAnalyses: YearAnalysis[];
}

interface GlobalReport {
  totalStudents: number;
  averageScore: number;
  bestStudent: any;
  worstStudent: any;
}

export const buildCenterReport = async (
  centerId: string,
  sessionId: string,
): Promise<CenterReport> => {
  const results = await StudentResult.find({
    centerId,
    sessionId,
    status: ResultStatus.PUBLISHED,
  })
    .populate("studentId", "firstName lastName matricNumber")
    .lean();

  const totalStudents = results.length;
  const passedStudents = results.filter(
    (result) => result.average >= 50,
  ).length;
  const failedStudents = totalStudents - passedStudents;
  const averageScore = totalStudents
    ? Number(
        (
          results.reduce((sum, result) => sum + (result.average || 0), 0) /
          totalStudents
        ).toFixed(2),
      )
    : 0;

  const sorted = [...results].sort(
    (left, right) => right.average - left.average,
  );
  const bestStudent = sorted[0] || null;
  const lowestStudent = sorted[sorted.length - 1] || null;

  const yearIds = [
    ...new Set(results.flatMap((r) => r.yearScores.map((ys) => ys.yearId.toString()))),
  ];
  const years = await AcademicYear.find({ _id: { $in: yearIds } })
    .select("name number")
    .lean();
  const yearMap = new Map(years.map((y) => [y._id.toString(), y]));

  const yearScoreMap = new Map<string, number[]>();
  for (const result of results) {
    for (const ys of result.yearScores) {
      const key = ys.yearId.toString();
      if (!yearScoreMap.has(key)) yearScoreMap.set(key, []);
      yearScoreMap.get(key)!.push(ys.score);
    }
  }

  const yearAnalyses: YearAnalysis[] = Array.from(yearScoreMap.entries())
    .map(([id, scores]) => {
      const year = yearMap.get(id);
      const avg = Number(
        (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      );
      return {
        yearName: year?.name || "Unknown",
        yearNumber: year?.number || 0,
        averageScore: avg,
        totalStudents: scores.length,
        highestScore: Math.max(...scores),
        lowestScore: Math.min(...scores),
      };
    })
    .sort((a, b) => a.yearNumber - b.yearNumber);

  return {
    totalStudents,
    passedStudents,
    failedStudents,
    passRate: totalStudents
      ? Number(((passedStudents / totalStudents) * 100).toFixed(2))
      : 0,
    averageScore,
    bestStudent,
    lowestStudent,
    yearAnalyses,
  };
};

export const buildGlobalReport = async (
  sessionId: string,
): Promise<GlobalReport> => {
  const filter: any = {
    sessionId,
    status: ResultStatus.PUBLISHED,
  };

  const results = await StudentResult.find(filter)
    .populate("studentId", "firstName lastName matricNumber center")
    .lean();

  const totalStudents = results.length;
  const averageScore = totalStudents
    ? Number(
        (
          results.reduce((sum, r) => sum + (r.average || 0), 0) / totalStudents
        ).toFixed(2),
      )
    : 0;

  const sorted = [...results].sort(
    (left, right) => right.average - left.average,
  );

  return {
    totalStudents,
    averageScore,
    bestStudent: sorted[0] || null,
    worstStudent: sorted[sorted.length - 1] || null,
  };
};