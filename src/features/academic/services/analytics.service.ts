import StudentResult, { ResultStatus } from "../results/model";
import Subject from "../subjects/model";
import Center from "../../center/model";

export interface StudentPerformanceData {
  sessions: {
    sessionName: string;
    termName: string;
    average: number;
    totalScore: number;
    status: string;
  }[];
  overallAverage: number;
}

export interface SubjectPerformanceSummary {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  averageScore: number;
  highestScore: number;
  lowestScore: number;
  totalStudents: number;
  gradeDistribution: Record<string, number>;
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
    status: { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] },
  })
    .populate("sessionId", "name")
    .populate("termId", "name")
    .sort({ createdAt: 1 })
    .lean();

  const sessions = results.map((r) => ({
    sessionName: (r.sessionId as any)?.name || "Unknown",
    termName: (r.termId as any)?.name || "Unknown",
    average: r.average,
    totalScore: r.totalScore,
    status: r.status,
  }));

  const overallAverage = sessions.length
    ? Number(
        (
          sessions.reduce((sum, s) => sum + s.average, 0) / sessions.length
        ).toFixed(2),
      )
    : 0;

  return { sessions, overallAverage };
};

export const getSubjectPerformance = async (
  sessionId?: string,
  termId?: string,
): Promise<SubjectPerformanceSummary[]> => {
  const filter: any = {
    status: { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] },
  };
  if (sessionId) filter.sessionId = sessionId;
  if (termId) filter.termId = termId;

  const results = await StudentResult.find(filter).lean();

  const subjectAgg = new Map<
    string,
    { scores: number[]; grades: Record<string, number> }
  >();

  for (const result of results) {
    for (const sub of result.subjects) {
      const key = sub.subjectId.toString();
      if (!subjectAgg.has(key)) {
        subjectAgg.set(key, { scores: [], grades: {} });
      }
      const entry = subjectAgg.get(key)!;
      entry.scores.push(sub.score);
      entry.grades[sub.grade] = (entry.grades[sub.grade] || 0) + 1;
    }
  }

  const subjectIds = Array.from(subjectAgg.keys());
  const subjects = await Subject.find({ _id: { $in: subjectIds } })
    .select("name code")
    .lean();
  const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));

  return Array.from(subjectAgg.entries()).map(([id, data]) => {
    const sub = subjectMap.get(id);
    const scores = data.scores;
    return {
      subjectId: id,
      subjectName: sub?.name || "Unknown",
      subjectCode: sub?.code || "",
      averageScore: Number(
        (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      ),
      highestScore: Math.max(...scores),
      lowestScore: Math.min(...scores),
      totalStudents: scores.length,
      gradeDistribution: data.grades,
    };
  });
};

export const getCenterPerformanceAnalytics = async (
  sessionId?: string,
  termId?: string,
): Promise<CenterPerformanceSummary[]> => {
  const filter: any = {
    status: { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] },
  };
  if (sessionId) filter.sessionId = sessionId;
  if (termId) filter.termId = termId;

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
