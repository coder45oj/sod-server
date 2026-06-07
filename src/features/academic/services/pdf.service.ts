import PDFDocument from "pdfkit";
import path from "path";

export interface ReportCardPayload {
  schoolName: string;
  centerName: string;
  studentName: string;
  studentId: string;
  matricNumber?: string;
  academicSession: string;
  years: { name: string; score: number; grade?: string; remark?: string }[];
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
  { label: "Year", width: 200, align: "left" },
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

export interface AggregatedReportPayload {
  type: "center" | "global";
  schoolName: string;
  centerName?: string;
  sessionName: string;
  generatedAt: string;
  totalStudents: number;
  passedStudents: number;
  failedStudents: number;
  passRate: number;
  averageScore: number;
  bestStudent: { name: string; matricNumber?: string; average: number };
  lowestStudent: { name: string; matricNumber?: string; average: number };
  yearAnalyses: {
    yearName: string;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
    totalStudents: number;
  }[];
  centerAnalyses?: {
    centerName: string;
    totalStudents: number;
    passRate: number;
    averageScore: number;
  }[];
  students?: {
    rank: number;
    name: string;
    matricNumber?: string;
    totalScore: number;
    average: number;
    passed: boolean;
  }[];
}

export const generateReportPdf = (
  payload: AggregatedReportPayload,
): Promise<Buffer> => {
  const document = new PDFDocument({ margin: MARGIN, size: "A4" });
  const chunks: Buffer[] = [];

  document.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));

  const completion = new Promise<Buffer>((resolve) => {
    document.on("end", () => resolve(Buffer.concat(chunks)));
  });

  try {
    const logoPath = path.resolve(__dirname, "../../../../public/logo.png");
    const rcgPath = path.resolve(__dirname, "../../../../public/rcg.png");
    document.image(logoPath, MARGIN, 30, { width: 80 });
    document.image(rcgPath, PAGE_WIDTH - MARGIN - 55, 35, { width: 55 });
  } catch {}

  const titleBoxWidth = 220;
  const titleBoxX = CENTER_X - titleBoxWidth / 2;

  document.fontSize(16).font("Helvetica-Bold").fillColor("#1a3c6e")
    .text(payload.schoolName, titleBoxX, 45, { width: titleBoxWidth, align: "center" });

  document.fontSize(9).font("Helvetica").fillColor("#555555")
    .text(payload.centerName || "All Centers", titleBoxX, 67, { width: titleBoxWidth, align: "center" });

  const sepY = 95;
  document.moveTo(MARGIN, sepY).lineTo(PAGE_WIDTH - MARGIN, sepY).lineWidth(1).stroke("#1a3c6e");

  let y = sepY + 16;
  document.fontSize(10).font("Helvetica-Bold").fillColor("#1a3c6e")
    .text(`${payload.type === "center" ? "Center" : "System"} Performance Report`, MARGIN, y);

  y += 20;
  document.fontSize(9).font("Helvetica").fillColor("#333333")
    .text(`Session: ${payload.sessionName}`, MARGIN, y);
  document.text(`Generated: ${payload.generatedAt}`, MARGIN + 250, y);

  // Summary card
  y += 24;
  const cardX = MARGIN;
  const cardW = CONTENT_WIDTH;
  document.rect(cardX, y, cardW, 40).fill("#f0f4f8");
  document.rect(cardX, y, cardW, 40).lineWidth(1).stroke("#1a3c6e");
  document.fillColor("#1a3c6e").fontSize(9).font("Helvetica-Bold");

  const colW = cardW / 5;
  const labels = ["Total", "Passed", "Failed", "Pass Rate", "Avg Score"];
  const values = [
    `${payload.totalStudents}`,
    `${payload.passedStudents}`,
    `${payload.failedStudents}`,
    `${payload.passRate}%`,
    `${payload.averageScore.toFixed(1)}`,
  ];
  for (let i = 0; i < 5; i++) {
    const cx = cardX + colW * i;
    document.text(labels[i], cx, y + 4, { width: colW, align: "center" });
    document.fillColor("#333333").font("Helvetica").fontSize(11)
      .text(values[i], cx, y + 18, { width: colW, align: "center" });
    document.fillColor("#1a3c6e").font("Helvetica-Bold").fontSize(9);
  }

  // Best / Lowest student
  y += 56;
  document.fillColor("#333333").font("Helvetica").fontSize(9);
  document.font("Helvetica-Bold").text("Best Student: ", MARGIN, y);
  document.font("Helvetica")
    .text(`${payload.bestStudent.name} (${payload.bestStudent.matricNumber || "—"}) — Avg: ${payload.bestStudent.average.toFixed(1)}`, MARGIN + 65, y);

  y += 14;
  document.font("Helvetica-Bold").text("Lowest Student: ", MARGIN, y);
  document.font("Helvetica")
    .text(`${payload.lowestStudent.name} (${payload.lowestStudent.matricNumber || "—"}) — Avg: ${payload.lowestStudent.average.toFixed(1)}`, MARGIN + 78, y);

  // Per-year analysis table
  y += 26;
  const yearCols: Column[] = [
    { label: "#", width: 30, align: "center" },
    { label: "Year", width: 100, align: "left" },
    { label: "Average", width: 70, align: "center" },
    { label: "Highest", width: 70, align: "center" },
    { label: "Lowest", width: 70, align: "center" },
    { label: "Students", width: 70, align: "center" },
  ];

  document.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
    .text("Per-Year Performance", MARGIN, y);
  y += 18;

  let x = TABLE_X;
  const yearTableW = yearCols.reduce((s, c) => s + c.width, 0);
  document.rect(x, y, yearTableW, 22).fill("#1a3c6e");
  document.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold");
  for (const col of yearCols) {
    document.text(col.label, x, y + 7, { width: col.width, align: "center" });
    x += col.width;
  }
  y += 22;
  document.fillColor("#000000");

  payload.yearAnalyses.forEach((ya, i) => {
    x = TABLE_X;
    const bg = i % 2 === 0 ? "#ffffff" : "#f9fafb";
    document.rect(x, y, yearTableW, 18).fill(bg);
    document.font("Helvetica").fontSize(9).fillColor("#333333");
    const cells = [
      `${i + 1}`, ya.yearName,
      `${ya.averageScore.toFixed(1)}`,
      `${ya.highestScore}`,
      `${ya.lowestScore}`,
      `${ya.totalStudents}`,
    ];
    for (let j = 0; j < yearCols.length; j++) {
      const col = yearCols[j];
      document.text(cells[j], x, y + 4, { width: col.width, align: col.align });
      x += col.width;
    }
    y += 18;
  });

  // Per-center breakdown (global reports only)
  if (payload.type === "global" && payload.centerAnalyses?.length) {
    y += 16;
    const centerCols: Column[] = [
      { label: "#", width: 30, align: "center" },
      { label: "Center", width: 150, align: "left" },
      { label: "Students", width: 70, align: "center" },
      { label: "Pass Rate", width: 70, align: "center" },
      { label: "Average", width: 70, align: "center" },
    ];
    document.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
      .text("Per-Center Breakdown", MARGIN, y);
    y += 18;

    x = TABLE_X;
    const centerTableW = centerCols.reduce((s, c) => s + c.width, 0);
    document.rect(x, y, centerTableW, 22).fill("#1a3c6e");
    document.fillColor("#ffffff").fontSize(9).font("Helvetica-Bold");
    for (const col of centerCols) {
      document.text(col.label, x, y + 7, { width: col.width, align: "center" });
      x += col.width;
    }
    y += 22;
    document.fillColor("#000000");

    payload.centerAnalyses.forEach((ca, i) => {
      x = TABLE_X;
      const bg = i % 2 === 0 ? "#ffffff" : "#f9fafb";
      document.rect(x, y, centerTableW, 18).fill(bg);
      document.font("Helvetica").fontSize(9).fillColor("#333333");
      const cells = [`${i + 1}`, ca.centerName, `${ca.totalStudents}`, `${ca.passRate}%`, `${ca.averageScore.toFixed(1)}`];
      for (let j = 0; j < centerCols.length; j++) {
        const col = centerCols[j];
        document.text(cells[j], x, y + 4, { width: col.width, align: col.align });
        x += col.width;
      }
      y += 18;
    });
  }

  // All students table (center reports only)
  if (payload.type === "center" && payload.students?.length) {
    if (y > 620) {
      document.addPage();
      y = MARGIN;
    } else {
      y += 16;
    }

    const studentCols: Column[] = [
      { label: "#", width: 25, align: "center" },
      { label: "Matric No", width: 90, align: "left" },
      { label: "Name", width: 150, align: "left" },
      { label: "Total", width: 50, align: "center" },
      { label: "Average", width: 55, align: "center" },
      { label: "Status", width: 50, align: "center" },
    ];
    document.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
      .text("All Students", MARGIN, y);
    y += 18;

    x = TABLE_X;
    const studentTableW = studentCols.reduce((s, c) => s + c.width, 0);
    document.rect(x, y, studentTableW, 22).fill("#1a3c6e");
    document.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
    for (const col of studentCols) {
      document.text(col.label, x, y + 7, { width: col.width, align: "center" });
      x += col.width;
    }
    y += 22;
    document.fillColor("#000000");

    for (const s of payload.students) {
      if (y > 750) {
        document.addPage();
        y = MARGIN;

        x = TABLE_X;
        document.rect(x, y, studentTableW, 22).fill("#1a3c6e");
        document.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
        for (const col of studentCols) {
          document.text(col.label, x, y + 7, { width: col.width, align: "center" });
          x += col.width;
        }
        y += 22;
        document.fillColor("#000000");
      }

      x = TABLE_X;
      const bg = s.rank % 2 === 0 ? "#ffffff" : "#f9fafb";
      document.rect(x, y, studentTableW, 18).fill(bg);
      document.font("Helvetica").fontSize(8).fillColor("#333333");
      const cells = [
        `${s.rank}`, s.matricNumber || "—",
        s.name,
        `${s.totalScore}`,
        `${s.average.toFixed(1)}`,
        s.passed ? "Passed" : "Failed",
      ];
      for (let j = 0; j < studentCols.length; j++) {
        const col = studentCols[j];
        document.text(cells[j], x, y + 4, { width: col.width, align: col.align });
        x += col.width;
      }
      y += 18;
    }
  }

  document.end();
  return completion;
};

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

  // ── Results Table ──────────────────────────────────────
  const tableTop = infoY + 55;
  document
    .fontSize(12)
    .font("Helvetica-Bold")
    .fillColor("#1a3c6e")
    .text("Academic Results", MARGIN, tableTop);

  let rowY = drawTableHeader(document, tableTop + 18);

  payload.years.forEach((year, index) => {
    rowY = drawTableRow(document, rowY, [
      `${index + 1}`,
      capitalize(year.name),
      `${year.score}`,
      year.grade || "—",
      year.remark || "",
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