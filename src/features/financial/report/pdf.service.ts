import PDFDocument from "pdfkit";
import path from "path";
import {
  PaymentReportData,
  RemittanceReportData,
} from "./service";

const PAGE_WIDTH = 595.28;
const MARGIN = 40;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CENTER_X = PAGE_WIDTH / 2;

const formatCurrency = (cents: number) =>
  `$${(cents / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function addHeader(doc: PDFKit.PDFDocument): number {
  try {
    const logoPath = path.resolve(__dirname, "../../../../public/logo.png");
    const rcgPath = path.resolve(__dirname, "../../../../public/rcg.png");
    doc.image(logoPath, MARGIN, 30, { width: 80 });
    doc.image(rcgPath, PAGE_WIDTH - MARGIN - 55, 35, { width: 55 });
  } catch {}

  const titleBoxWidth = 220;
  const titleBoxX = CENTER_X - titleBoxWidth / 2;
  doc
    .fontSize(16).font("Helvetica-Bold").fillColor("#1a3c6e")
    .text("School of Disciples", titleBoxX, 45, { width: titleBoxWidth, align: "center" });

  const sepY = 95;
  doc
    .moveTo(MARGIN, sepY)
    .lineTo(PAGE_WIDTH - MARGIN, sepY)
    .lineWidth(1)
    .stroke("#1a3c6e");
  return sepY + 16;
}

function addSummaryCard(
  doc: PDFKit.PDFDocument,
  y: number,
  items: { label: string; value: string }[],
) {
  const cardX = MARGIN;
  const cardW = CONTENT_WIDTH;
  const colsPerRow = 3;
  const rowCount = Math.ceil(items.length / colsPerRow);
  const rowH = 40;
  const cardH = rowCount * rowH;

  doc.rect(cardX, y, cardW, cardH).fill("#f0f4f8");
  doc.rect(cardX, y, cardW, cardH).lineWidth(1).stroke("#1a3c6e");

  const colW = cardW / colsPerRow;
  items.forEach((item, i) => {
    const row = Math.floor(i / colsPerRow);
    const col = i % colsPerRow;
    const cx = cardX + colW * col;
    const cy = y + row * rowH;
    doc.fillColor("#1a3c6e").fontSize(8).font("Helvetica-Bold")
      .text(item.label, cx, cy + 3, { width: colW, align: "center" });
    doc.fillColor("#333333").font("Helvetica").fontSize(10)
      .text(item.value, cx, cy + 16, { width: colW, align: "center" });
  });

  return y + cardH + 10;
}

function addTableHeader(
  doc: PDFKit.PDFDocument,
  y: number,
  columns: { label: string; width: number; align: "left" | "center" | "right" }[],
) {
  const tableW = columns.reduce((s, c) => s + c.width, 0);
  let x = MARGIN;
  doc.rect(x, y, tableW, 22).fill("#1a3c6e");
  doc.fillColor("#ffffff").fontSize(8).font("Helvetica-Bold");
  for (const col of columns) {
    doc.text(col.label, x, y + 7, { width: col.width, align: "center" });
    x += col.width;
  }
  doc.fillColor("#000000");
  return y + 22;
}

function addTableRow(
  doc: PDFKit.PDFDocument,
  y: number,
  columns: { label: string; width: number; align: "left" | "center" | "right" }[],
  cells: string[],
  isEven: boolean,
) {
  const tableW = columns.reduce((s, c) => s + c.width, 0);
  let x = MARGIN;
  const bg = isEven ? "#ffffff" : "#f9fafb";
  doc.rect(x, y, tableW, 18).fill(bg);
  doc.font("Helvetica").fontSize(7).fillColor("#333333");
  for (let i = 0; i < columns.length; i++) {
    const col = columns[i];
    const text = cells[i] || "";
    if (col.align === "center") {
      doc.text(text, x, y + 5, { width: col.width, align: "center" });
    } else {
      doc.text(text, x + 3, y + 5, { width: col.width - 3, align: "left" });
    }
    x += col.width;
  }
  return y + 18;
}

// ─── Payment Report PDF ──────────────────────────────────────────────────────

export const generatePaymentReportPdf = (
  data: PaymentReportData,
): Promise<Buffer> => {
  const doc = new PDFDocument({ margin: MARGIN, size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
  const completion = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  let y = addHeader(doc);

  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1a3c6e")
    .text("Financial Report", MARGIN, y);
  y += 18;
  doc.fontSize(9).font("Helvetica").fillColor("#333333")
    .text(`Scope: ${data.scopeLabel}`, MARGIN, y)
    .text(`Generated: ${data.generatedAt}`, MARGIN, y + 13)
    .text(
      `Date Range: ${data.dateFrom || "N/A"} — ${data.dateTo || "N/A"}`,
      MARGIN,
      y + 26,
    );
  y += 46;

  y = addSummaryCard(doc, y, [
    { label: "Total Transactions", value: `${data.totalTransactions}` },
    { label: "Total Amount", value: formatCurrency(data.totalAmount) },
    { label: "Successful", value: `${data.successfulTransactions}` },
    { label: "Pending", value: `${data.pendingTransactions}` },
    { label: "Failed", value: `${data.failedTransactions}` },
    { label: "Average Amount", value: formatCurrency(data.averageAmount) },
  ]);

  // Center breakdown
  if (data.centerBreakdown.length > 0) {
    doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
      .text("Center Breakdown", MARGIN, y);
    y += 18;

    const centerCols = [
      { label: "#", width: 25, align: "center" as const },
      { label: "Center", width: 200, align: "left" as const },
      { label: "Transactions", width: 85, align: "center" as const },
      { label: "Amount", width: 100, align: "center" as const },
    ];

    y = addTableHeader(doc, y, centerCols);
    data.centerBreakdown.forEach((c, i) => {
      if (y > 720) { doc.addPage(); y = MARGIN + 20; y = addTableHeader(doc, y, centerCols); }
      y = addTableRow(doc, y, centerCols, [
        `${i + 1}`,
        c.centerName,
        `${c.transactions}`,
        formatCurrency(c.amount),
      ], i % 2 === 0);
    });
    y += 10;
  }

  // Transaction details
  if (data.transactions.length > 0) {
    if (y > 620) { doc.addPage(); y = MARGIN; } else { y += 10; }

    doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
      .text("Transaction Details", MARGIN, y);
    y += 18;

    const txCols = [
      { label: "Date", width: 65, align: "left" as const },
      { label: "Ref", width: 140, align: "left" as const },
      { label: "Description", width: 100, align: "left" as const },
      { label: "Center", width: 100, align: "left" as const },
      { label: "Status", width: 55, align: "center" as const },
      { label: "Amount", width: 70, align: "center" as const },
    ];

    if (y > 720) { doc.addPage(); y = MARGIN; }
    y = addTableHeader(doc, y, txCols);
    data.transactions.forEach((t, i) => {
      if (y > 740) { doc.addPage(); y = MARGIN; y = addTableHeader(doc, y, txCols); }
      y = addTableRow(doc, y, txCols, [
        t.date,
        t.transactionRef.slice(-8),
        t.description,
        t.center,
        t.status,
        t.amountFormatted,
      ], i % 2 === 0);
    });
  }

  doc.end();
  return completion;
};

// ─── Remittance Report PDF ───────────────────────────────────────────────────

export const generateRemittanceReportPdf = (
  data: RemittanceReportData,
): Promise<Buffer> => {
  const doc = new PDFDocument({ margin: MARGIN, size: "A4" });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
  const completion = new Promise<Buffer>((resolve) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
  });

  let y = addHeader(doc);

  doc.fontSize(12).font("Helvetica-Bold").fillColor("#1a3c6e")
    .text("Coordinator Remittance Report", MARGIN, y);
  y += 18;
  doc.fontSize(9).font("Helvetica").fillColor("#333333")
    .text(`Scope: ${data.scopeLabel}`, MARGIN, y)
    .text(`Generated: ${data.generatedAt}`, MARGIN, y + 13)
    .text(
      `Date Range: ${data.dateFrom || "N/A"} — ${data.dateTo || "N/A"}`,
      MARGIN,
      y + 26,
    );
  y += 46;

  y = addSummaryCard(doc, y, [
    { label: "Total Remittances", value: `${data.totalRemittances}` },
    { label: "Total Amount Submitted", value: formatCurrency(data.totalAmount) },
    { label: "Confirmed", value: `${data.confirmedRemittances}` },
    { label: "Total Confirmed Amount", value: formatCurrency(data.totalConfirmedAmount) },
    { label: "Pending Confirmation", value: `${data.pendingRemittances}` },
    { label: "Rejected", value: `${data.rejectedRemittances}` },
  ]);

  // Center breakdown
  if (data.centerBreakdown.length > 0) {
    doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
      .text("Center Breakdown", MARGIN, y);
    y += 18;

    const centerCols = [
      { label: "#", width: 25, align: "center" as const },
      { label: "Center", width: 200, align: "left" as const },
      { label: "Remittances", width: 85, align: "center" as const },
      { label: "Confirmed Amount", width: 100, align: "center" as const },
    ];

    y = addTableHeader(doc, y, centerCols);
    data.centerBreakdown.forEach((c, i) => {
      if (y > 720) { doc.addPage(); y = MARGIN + 20; y = addTableHeader(doc, y, centerCols); }
      y = addTableRow(doc, y, centerCols, [
        `${i + 1}`,
        c.centerName,
        `${c.remittances}`,
        formatCurrency(c.confirmedAmount),
      ], i % 2 === 0);
    });
    y += 10;
  }

  // Remittance details
  if (data.remittances.length > 0) {
    if (y > 600) { doc.addPage(); y = MARGIN; } else { y += 10; }

    doc.fontSize(11).font("Helvetica-Bold").fillColor("#1a3c6e")
      .text("Remittance Details", MARGIN, y);
    y += 18;

    const rCols = [
      { label: "Date", width: 60, align: "left" as const },
      { label: "Coordinator", width: 90, align: "left" as const },
      { label: "Center", width: 80, align: "left" as const },
      { label: "Method", width: 50, align: "center" as const },
      { label: "Amount", width: 60, align: "center" as const },
      { label: "Status", width: 55, align: "center" as const },
      { label: "Description", width: 95, align: "left" as const },
    ];

    if (y > 720) { doc.addPage(); y = MARGIN; }
    y = addTableHeader(doc, y, rCols);
    data.remittances.forEach((r, i) => {
      if (y > 740) { doc.addPage(); y = MARGIN; y = addTableHeader(doc, y, rCols); }
      y = addTableRow(doc, y, rCols, [
        r.date,
        r.coordinator,
        r.center,
        r.method,
        r.amountFormatted,
        r.status,
        r.description,
      ], i % 2 === 0);
    });
  }

  doc.end();
  return completion;
};
