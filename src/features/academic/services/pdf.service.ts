import PDFDocument from "pdfkit";

export interface ReportCardPayload {
  schoolName: string;
  centerName: string;
  studentName: string;
  studentId: string;
  matricNumber?: string;
  academicSession: string;
  term: string;
  subjects: { name: string; score: number; grade: string; remark?: string }[];
  totalScore: number;
  average: number;
  position?: string;
  remark: string;
}

export const generateReportCardPdf = (
  payload: ReportCardPayload,
): Promise<Buffer> => {
  const document = new PDFDocument({ margin: 40, size: "A4" });
  const chunks: Buffer[] = [];

  document.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));

  const completion = new Promise<Buffer>((resolve) => {
    document.on("end", () => resolve(Buffer.concat(chunks)));
  });

  document.fontSize(18).text(payload.schoolName, { align: "center" });
  document.moveDown(0.5);
  document.fontSize(12).text(`Center: ${payload.centerName}`, { align: "center" });
  document.text(`Student: ${payload.studentName} (${payload.studentId})`, {
    align: "center",
  });
  document.text(`Session: ${payload.academicSession} | Term: ${payload.term}`, {
    align: "center",
  });
  document.moveDown(1);
  document.fontSize(14).text("Academic Results");
  document.moveDown(0.5);

  payload.subjects.forEach((subject) => {
    document
      .fontSize(11)
      .text(
        `${subject.name}: ${subject.score} (${subject.grade})${
          subject.remark ? ` - ${subject.remark}` : ""
        }`,
      );
  });

  document.moveDown(1);
  document.text(`Total Score: ${payload.totalScore}`);
  document.text(`Average: ${payload.average}`);
  if (payload.position) document.text(`Position: ${payload.position}`);
  document.text(`Remark: ${payload.remark}`);
  document.end();

  return completion;
};
