import StudentResult, { ResultStatus } from "../results/model";
import { AcademicYear } from "../session/model";
import Center from "../../center/model";

export interface StudentPerformanceData {
  sessions: {
    sessionName: string;
    yearName: string;
    average: number;
    totalScore: number;
    status: string;
  }[];
  overallAverage: number;
}

export interface YearPerformanceSummary {
  yearId: string;
  yearName: string;
  yearNumber: number;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  totalStudents: number;
}

export interface CenterPerformanceSummary {
  centerId: string;
  centerName: string;
  totalStudents: number;
  averageScore: number;
  passRate: number;
}

export const getStudentPerformance = async (
  studentId: string,
): Promise<StudentPerformanceData> => {
  const results = await StudentResult.find({
    studentId,
    status: ResultStatus.PUBLISHED,
  })
    .populate("sessionId", "name")
    .populate("yearScores.yearId", "name")
    .sort({ createdAt: 1 })
    .lean();

  const sessions = results.flatMap((r) =>
    r.yearScores.map((ys) => ({
      sessionName: (r.sessionId as any)?.name || "Unknown",
      yearName: (ys.yearId as any)?.name || "Unknown",
      average: ys.score,
      totalScore: ys.score,
      status: r.status,
    })),
  );

  const overallAverage = sessions.length
    ? Number(
        (
          sessions.reduce((sum, s) => sum + s.average, 0) / sessions.length
        ).toFixed(2),
      )
    : 0;

  return { sessions, overallAverage };
};

export const getYearPerformance = async (
  sessionId?: string,
  centerId?: string,
): Promise<YearPerformanceSummary[]> => {
  const filter: any = {
    status: ResultStatus.PUBLISHED,
  };
  if (sessionId) filter.sessionId = sessionId;
  if (centerId) filter.centerId = centerId;

  const results = await StudentResult.find(filter).lean();

  const yearAgg = new Map<
    string,
    { scores: number[] }
  >();

  for (const result of results) {
    for (const ys of result.yearScores) {
      const key = ys.yearId.toString();
      if (!yearAgg.has(key)) {
        yearAgg.set(key, { scores: [] });
      }
      const entry = yearAgg.get(key)!;
      entry.scores.push(ys.score);
    }
  }

  const yearIds = Array.from(yearAgg.keys());
  const years = await AcademicYear.find({ _id: { $in: yearIds } })
    .select("name number")
    .lean();
  const yearMap = new Map(years.map((y) => [y._id.toString(), y]));

  return Array.from(yearAgg.entries())
    .map(([id, data]) => {
      const year = yearMap.get(id);
      const scores = data.scores;
      return {
        yearId: id,
        yearName: year?.name || "Unknown",
        yearNumber: year?.number || 0,
        averageScore: Number(
          (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
        ),
        highestScore: Math.max(...scores),
        lowestScore: Math.min(...scores),
        totalStudents: scores.length,
      };
    })
    .sort((a, b) => a.yearNumber - b.yearNumber);
};

export const getCenterPerformanceAnalytics = async (
  sessionId?: string,
  centerId?: string,
): Promise<CenterPerformanceSummary[]> => {
  const filter: any = {
    status: ResultStatus.PUBLISHED,
  };
  if (sessionId) filter.sessionId = sessionId;
  if (centerId) filter.centerId = centerId;

  const results = await StudentResult.find(filter).lean();

  const centerAgg = new Map<
    string,
    { scores: number[]; passed: number }
  >();

  for (const result of results) {
    const key = result.centerId.toString();
    if (!centerAgg.has(key)) {
      centerAgg.set(key, { scores: [], passed: 0 });
    }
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

  return Array.from(centerAgg.entries()).map(([id, data]) => {
    const scores = data.scores;
    const avg = Number(
      (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
    );
    return {
      centerId: id,
      centerName: centerMap.get(id)?.name || "Unknown",
      totalStudents: scores.length,
      averageScore: avg,
      passRate: Number(((data.passed / scores.length) * 100).toFixed(2)),
    };
  });
};