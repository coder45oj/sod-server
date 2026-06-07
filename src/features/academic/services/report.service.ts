import StudentResult, { ResultStatus } from "../results/model";
import { AcademicYear } from "../session/model";
import Center from "../../center/model";

interface YearAnalysis {
  yearName: string;
  yearNumber: number;
  averageScore: number;
  totalStudents: number;
  highestScore: number;
  lowestScore: number;
}

interface StudentSummary {
  rank: number;
  studentId: string;
  matricNumber?: string;
  firstName: string;
  lastName: string;
  totalScore: number;
  average: number;
  passed: boolean;
}

interface CenterAnalysis {
  centerId: string;
  centerName: string;
  totalStudents: number;
  passedStudents: number;
  passRate: number;
  averageScore: number;
}

interface CenterReport {
  centerName: string;
  sessionName: string;
  totalStudents: number;
  passedStudents: number;
  failedStudents: number;
  passRate: number;
  averageScore: number;
  bestStudent: any;
  lowestStudent: any;
  yearAnalyses: YearAnalysis[];
  students: StudentSummary[];
}

interface GlobalReport {
  sessionName: string;
  totalStudents: number;
  passedStudents: number;
  failedStudents: number;
  passRate: number;
  averageScore: number;
  bestStudent: any;
  worstStudent: any;
  centerAnalyses: CenterAnalysis[];
  yearAnalyses: YearAnalysis[];
}

export const buildCenterReport = async (
  centerId: string,
  sessionId: string,
): Promise<CenterReport> => {
  const [center, session] = await Promise.all([
    Center.findById(centerId).select("name").lean(),
    AcademicYear.findOne({ sessionId }).populate("sessionId", "name").lean(),
  ]);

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

  const students: StudentSummary[] = sorted.map((r, i) => {
    const s = r.studentId as any;
    return {
      rank: i + 1,
      studentId: s?._id?.toString() || "",
      matricNumber: s?.matricNumber,
      firstName: s?.firstName || "",
      lastName: s?.lastName || "",
      totalScore: r.totalScore,
      average: r.average,
      passed: r.average >= 50,
    };
  });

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
    centerName: center?.name || "Unknown",
    sessionName: (session?.sessionId as any)?.name || "Unknown",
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
    students,
  };
};

export const buildGlobalReport = async (
  sessionId: string,
): Promise<GlobalReport> => {
  const session = await AcademicYear.findOne({ sessionId })
    .populate("sessionId", "name")
    .lean();

  const results = await StudentResult.find({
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
          results.reduce((sum, r) => sum + (r.average || 0), 0) / totalStudents
        ).toFixed(2),
      )
    : 0;

  const sorted = [...results].sort(
    (left, right) => right.average - left.average,
  );
  const bestStudent = sorted[0] || null;
  const worstStudent = sorted[sorted.length - 1] || null;

  // Per-center breakdown
  const centerAgg = new Map<string, { scores: number[]; passed: number }>();
  for (const result of results) {
    const key = result.centerId.toString();
    if (!centerAgg.has(key)) centerAgg.set(key, { scores: [], passed: 0 });
    const entry = centerAgg.get(key)!;
    entry.scores.push(result.average);
    if (result.average >= 50) entry.passed++;
  }

  const centers = await Center.find({
    _id: { $in: Array.from(centerAgg.keys()) },
  })
    .select("name")
    .lean();
  const centerMap = new Map(centers.map((c) => [c._id.toString(), c]));

  const centerAnalyses: CenterAnalysis[] = Array.from(centerAgg.entries())
    .map(([id, data]) => {
      const avg = Number(
        (data.scores.reduce((a, b) => a + b, 0) / data.scores.length).toFixed(2),
      );
      return {
        centerId: id,
        centerName: centerMap.get(id)?.name || "Unknown",
        totalStudents: data.scores.length,
        passedStudents: data.passed,
        passRate: Number(((data.passed / data.scores.length) * 100).toFixed(2)),
        averageScore: avg,
      };
    })
    .sort((a, b) => b.averageScore - a.averageScore);

  // Per-year breakdown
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
    sessionName: (session?.sessionId as any)?.name || "Unknown",
    totalStudents,
    passedStudents,
    failedStudents,
    passRate: totalStudents
      ? Number(((passedStudents / totalStudents) * 100).toFixed(2))
      : 0,
    averageScore,
    bestStudent,
    worstStudent,
    centerAnalyses,
    yearAnalyses,
  };
};