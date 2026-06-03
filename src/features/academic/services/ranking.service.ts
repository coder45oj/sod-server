export interface RankEntry {
  studentId: string;
  totalScore: number;
  average: number;
  [key: string]: any;
}

export const calculatePositionLabel = (position: number): string => {
  const suffixes = ["th", "st", "nd", "rd"];
  const value = position % 100;
  return `${position}${suffixes[(value - 20) % 10] || suffixes[value] || suffixes[0]}`;
};

export const calculateCenterRankings = (
  entries: RankEntry[],
): (RankEntry & { position: number; positionLabel: string })[] => {
  const orderedEntries = [...entries].sort(
    (left, right) => right.totalScore - left.totalScore,
  );
  return orderedEntries.map((entry, index) => ({
    ...entry,
    position: index + 1,
    positionLabel: calculatePositionLabel(index + 1),
  }));
};

export const calculateStudentRanking = calculateCenterRankings;
