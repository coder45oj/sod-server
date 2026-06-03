import { Types } from "mongoose";
import StudentResult, { ResultStatus } from "../results/model";
import Subject from "../subjects/model";

interface CenterReport {
  totalStudents: number;
  passedStudents: number;
  failedStudents: number;
  passRate: number;
  averageScore: number;
  bestStudent: any;
  lowestStudent: any;
  subjectAnalyses: any[];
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
  termId: string,
): Promise<CenterReport> => {
  const results = await StudentResult.find({
    centerId,
    sessionId,
    termId,
    status: { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] },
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

  const subjectIds = [
    ...new Set(results.flatMap((r) => r.subjects.map((s) => s.subjectId.toString()))),
  ];
  const subjects = await Subject.find({ _id: { $in: subjectIds } })
    .select("name code")
    .lean();
  const subjectMap = new Map(subjects.map((s) => [s._id.toString(), s]));

  const subjectScoreMap = new Map<string, number[]>();
  for (const result of results) {
    for (const sub of result.subjects) {
      const key = sub.subjectId.toString();
      if (!subjectScoreMap.has(key)) subjectScoreMap.set(key, []);
      subjectScoreMap.get(key)!.push(sub.score);
    }
  }

  const subjectAnalyses = Array.from(subjectScoreMap.entries()).map(
    ([id, scores]) => {
      const sub = subjectMap.get(id);
      const avg = Number(
        (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2),
      );
      return {
        subjectId: id,
        subjectName: sub?.name || "Unknown",
        subjectCode: sub?.code || "",
        averageScore: avg,
        totalStudents: scores.length,
        highestScore: Math.max(...scores),
        lowestScore: Math.min(...scores),
      };
    },
  );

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
    subjectAnalyses,
  };
};

export const buildGlobalReport = async (
  sessionId: string,
  termId?: string,
): Promise<GlobalReport> => {
  const filter: any = {
    sessionId,
    status: { $in: [ResultStatus.PUBLISHED, ResultStatus.LOCKED] },
  };
  if (termId) filter.termId = termId;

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
