import PDFDocument from "pdfkit";
import path from "path";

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

interface Column {
  label: string;
  width: number;
  align: "left" | "center" | "right";
}

const PAGE_WIDTH = 595.28;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CENTER_X = PAGE_WIDTH / 2;
const TABLE_X = MARGIN;

const COLUMNS: Column[] = [
  { label: "#", width: 30, align: "center" },
  { label: "Subject", width: 200, align: "left" },
  { label: "Score", width: 70, align: "center" },
  { label: "Grade", width: 70, align: "center" },
  { label: "Remark", width: 115, align: "left" },
];

const TABLE_WIDTH = COLUMNS.reduce((s, c) => s + c.width, 0);

function capitalize(str: string): string {
  return str.replace(/\b\w/g, (c) => c.toUpperCase());
}

function drawTableHeader(doc: PDFKit.PDFDocument, y: number) {
  let x = TABLE_X;
  doc.rect(x, y, TABLE_WIDTH, 22).fill("#1a3c6e");
  doc.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold");

  for (const col of COLUMNS) {
    doc.text(col.label, x, y + 7, { width: col.width, align: "center" });
    x += col.width;
  }

  doc.fillColor("#000000");
  return y + 22;
}

function drawTableRow(
  doc: PDFKit.PDFDocument,
  y: number,
  cells: string[],
  isSummary: boolean = false,
) {
  let x = TABLE_X;

  doc
    .rect(x, y, TABLE_WIDTH, 20)
    .fill(isSummary ? "#f0f4f8" : "#ffffff");
  doc
    .rect(x, y, TABLE_WIDTH, 20)
    .lineWidth(0.5)
    .stroke("#cccccc");

  for (let i = 0; i < COLUMNS.length; i++) {
    const col = COLUMNS[i];
    const text = cells[i] || "";

    doc
      .fillColor(isSummary ? "#1a3c6e" : "#333333")
      .font(isSummary ? "Helvetica-Bold" : "Helvetica")
      .fontSize(9);

    if (col.align === "center") {
      doc.text(text, x, y + 5, { width: col.width, align: "center" });
    } else {
      doc.text(text, x + 4, y + 5, { width: col.width - 4, align: "left" });
    }

    x += col.width;
  }

  doc.fillColor("#000000");
  return y + 20;
}

export const generateReportCardPdf = (
  payload: ReportCardPayload,
): Promise<Buffer> => {
  const document = new PDFDocument({ margin: MARGIN, size: "A4" });
  const chunks: Buffer[] = [];

  document.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));

  const completion = new Promise<Buffer>((resolve) => {
    document.on("end", () => resolve(Buffer.concat(chunks)));
  });

  // ── Header with Logos ──────────────────────────────────
  try {
    const logoPath = path.resolve(__dirname, "../../../../public/logo.png");
    const rcgPath = path.resolve(__dirname, "../../../../public/rcg.png");
    document.image(logoPath, MARGIN, 30, { width: 80 });
    document.image(rcgPath, PAGE_WIDTH - MARGIN - 55, 35, { width: 55 });
  } catch {
    // Logos not found — proceed without them
  }

  const titleBoxWidth = 220;
  const titleBoxX = CENTER_X - titleBoxWidth / 2;

  document
    .fontSize(16)
    .font("Helvetica-Bold")
    .fillColor("#1a3c6e")
    .text(payload.schoolName, titleBoxX, 45, {
      width: titleBoxWidth,
      align: "center",
    });

  document
    .fontSize(9)
    .font("Helvetica")
    .fillColor("#555555")
    .text(payload.centerName, titleBoxX, 67, {
      width: titleBoxWidth,
      align: "center",
    });

  // ── Separator line ─────────────────────────────────────
  const sepY = 95;
  document
    .moveTo(MARGIN, sepY)
    .lineTo(PAGE_WIDTH - MARGIN, sepY)
    .lineWidth(1)
    .stroke("#1a3c6e");

  // ── Student Info ───────────────────────────────────────
  const infoY = sepY + 16;
  document.fontSize(10).font("Helvetica").fillColor("#333333");

  const leftColX = MARGIN;
  const rightColX = CENTER_X + 10;

  const labelStyle = { width: 90 } as const;
  const valueStyle = { width: 180 } as const;

  document.font("Helvetica").text("Student Name:", leftColX, infoY, labelStyle);
  document
    .font("Helvetica-Bold")
    .text(capitalize(payload.studentName), leftColX + 85, infoY, valueStyle);

  const matricDisplay = payload.matricNumber || "—";
  document.font("Helvetica").text("Matric No:", rightColX, infoY, { width: 70 });
  document
    .font("Helvetica-Bold")
    .text(matricDisplay, rightColX + 60, infoY, valueStyle);

  document
    .font("Helvetica")
    .text("Session:", leftColX, infoY + 18, { width: 50 });
  document
    .font("Helvetica-Bold")
    .text(payload.academicSession, leftColX + 50, infoY + 18, {
      width: 150,
    });

  document
    .font("Helvetica")
    .text("Term:", rightColX, infoY + 18, { width: 40 });
  document
    .font("Helvetica-Bold")
    .text(payload.term, rightColX + 35, infoY + 18, { width: 150 });

  // ── Results Table ──────────────────────────────────────
  const tableTop = infoY + 55;
  document
    .fontSize(12)
    .font("Helvetica-Bold")
    .fillColor("#1a3c6e")
    .text("Academic Results", MARGIN, tableTop);

  let rowY = drawTableHeader(document, tableTop + 18);

  payload.subjects.forEach((subject, index) => {
    rowY = drawTableRow(document, rowY, [
      `${index + 1}`,
      capitalize(subject.name),
      `${subject.score}`,
      subject.grade,
      subject.remark || "",
    ]);
  });

  rowY = drawTableRow(
    document,
    rowY,
    ["", "TOTAL", `${payload.totalScore}`, "", ""],
    true,
  );

  rowY = drawTableRow(
    document,
    rowY,
    ["", "AVERAGE", `${payload.average.toFixed(1)}`, "", ""],
    true,
  );

  // ── Footer Info ────────────────────────────────────────
  const footerY = rowY + 18;

  if (payload.position) {
    document
      .fontSize(11)
      .font("Helvetica-Bold")
      .fillColor("#1a3c6e")
      .text(`Position: ${payload.position}`, MARGIN, footerY);
  }

  document
    .fontSize(11)
    .font("Helvetica")
    .fillColor("#333333")
    .text(
      `Remark: ${payload.remark}`,
      MARGIN,
      footerY + (payload.position ? 22 : 0),
    );

  document.end();
  return completion;
};
