import Payment from "../../payment/model";
import Remittance from "../../remittance/model";
import Center from "../../center/model";
import { User } from "../../user/model";
import moment from "moment";
import { titleCaseName } from "../../../utilities/helpers";

const isSuccessfulPayment = (status: string) =>
  ["paid", "success", "completed"].includes(status);

const isFailedPayment = (status: string) =>
  ["failed", "cancelled", "error"].includes(status);

// ─── Payment Report ──────────────────────────────────────────────────────────

export interface PaymentReportRow {
  date: string;
  transactionRef: string;
  description: string;
  center: string;
  status: string;
  amountFormatted: string;
  amount: number;
}

export interface PaymentCenterBreakdown {
  centerName: string;
  transactions: number;
  amount: number;
}

export interface PaymentReportData {
  scopeLabel: string;
  generatedAt: string;
  totalTransactions: number;
  successfulTransactions: number;
  pendingTransactions: number;
  failedTransactions: number;
  totalAmount: number;
  averageAmount: number;
  dateFrom?: string;
  dateTo?: string;
  centerBreakdown: PaymentCenterBreakdown[];
  transactions: PaymentReportRow[];
}

export const buildPaymentReport = async (options: {
  academicYear?: string;
  sessionId?: string;
  centerId?: string;
  userRole: string;
  userId?: string;
}): Promise<PaymentReportData> => {
  let query: any = {};
  if (options.academicYear) query.academicYear = options.academicYear;
  if (options.sessionId) query.sessionId = options.sessionId;

  if (options.centerId) {
    const centerStudents = await User.find({ center: options.centerId, type: "user" })
      .select("_id")
      .lean();
    const studentIds = centerStudents.map((s) => s._id);
    query.studentId = { $in: studentIds };
  }

  const payments = await Payment.find(query)
    .populate({
      path: "studentId",
      select: "firstName lastName center",
      populate: { path: "center", select: "name" },
    })
    .sort({ createdAt: -1 })
    .lean();

  const totalTransactions = payments.length;
  const successfulTransactions = payments.filter((p) =>
    isSuccessfulPayment(p.status),
  ).length;
  const failedTransactions = payments.filter((p) =>
    isFailedPayment(p.status),
  ).length;
  const pendingTransactions =
    totalTransactions - successfulTransactions - failedTransactions;
  const totalAmount = payments.reduce(
    (sum, p) => sum + (p.amount || 0),
    0,
  );
  const averageAmount = totalTransactions
    ? Math.round(totalAmount / totalTransactions)
    : 0;

  const timestamps = payments
    .map((p) => new Date(p.createdAt).getTime())
    .filter((v) => Number.isFinite(v));
  const minTime = timestamps.length ? Math.min(...timestamps) : undefined;
  const maxTime = timestamps.length ? Math.max(...timestamps) : undefined;

  const centerMap = new Map<
    string,
    { transactions: number; amount: number }
  >();
  payments.forEach((payment) => {
    const student = payment.studentId as any;
    const center = student?.center as any;
    const centerName = center?.name || "Unknown";
    const prev = centerMap.get(centerName) ?? {
      transactions: 0,
      amount: 0,
    };
    centerMap.set(centerName, {
      transactions: prev.transactions + 1,
      amount: prev.amount + (payment.amount || 0),
    });
  });

  const centerBreakdown: PaymentCenterBreakdown[] = Array.from(
    centerMap.entries(),
  )
    .map(([centerName, stats]) => ({
      centerName,
      transactions: stats.transactions,
      amount: stats.amount,
    }))
    .sort((a, b) => b.amount - a.amount);

  const transactions: PaymentReportRow[] = payments.map((payment) => {
    const student = payment.studentId as any;
    const center = student?.center as any;
    return {
      date: moment(payment.createdAt).format("MM/DD/YYYY"),
      transactionRef: payment._id.toString(),
      description: payment.description || "Registration Fee",
      center: center?.name || "Unknown",
      status: payment.status,
      amountFormatted: `$${(payment.amount / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      amount: payment.amount,
    };
  });

  const yearLabel = options.academicYear || "All Years";
  const centerLabel =
    centerBreakdown.length === 1
      ? centerBreakdown[0].centerName
      : options.centerId
        ? "Selected Center"
        : "All Centers";

  return {
    scopeLabel: `${yearLabel} — ${centerLabel}`,
    generatedAt: moment().format("MM/DD/YYYY, HH:mm"),
    totalTransactions,
    successfulTransactions,
    pendingTransactions,
    failedTransactions,
    totalAmount,
    averageAmount,
    dateFrom: minTime ? moment(minTime).format("MM/DD/YYYY") : undefined,
    dateTo: maxTime ? moment(maxTime).format("MM/DD/YYYY") : undefined,
    centerBreakdown,
    transactions,
  };
};

// ─── Remittance Report ───────────────────────────────────────────────────────

export interface RemittanceReportRow {
  date: string;
  coordinator: string;
  center: string;
  method: string;
  amountFormatted: string;
  amount: number;
  status: string;
  description: string;
}

export interface RemittanceCenterBreakdown {
  centerName: string;
  remittances: number;
  confirmedAmount: number;
}

export interface RemittanceReportData {
  scopeLabel: string;
  generatedAt: string;
  totalRemittances: number;
  confirmedRemittances: number;
  pendingRemittances: number;
  rejectedRemittances: number;
  totalConfirmedAmount: number;
  totalAmount: number;
  dateFrom?: string;
  dateTo?: string;
  centerBreakdown: RemittanceCenterBreakdown[];
  remittances: RemittanceReportRow[];
}

export const buildRemittanceReport = async (options: {
  academicYear?: string;
  sessionId?: string;
  centerId?: string;
  userRole: string;
  userId?: string;
}): Promise<RemittanceReportData> => {
  const query: any = {};
  if (options.academicYear) query.academicYear = options.academicYear;
  if (options.sessionId) query.sessionId = options.sessionId;
  if (options.centerId) query.centerId = options.centerId;

  const remittances = await Remittance.find(query)
    .populate("coordinatorId", "firstName lastName")
    .populate("centerId", "name")
    .sort({ createdAt: -1 })
    .lean();

  const totalRemittances = remittances.length;
  const confirmedList = remittances.filter((r) => r.status === "paid");
  const pendingList = remittances.filter(
    (r) => r.status === "pending_confirmation",
  );
  const rejectedList = remittances.filter((r) => r.status === "rejected");

  const totalConfirmedAmount = confirmedList.reduce(
    (sum, r) => sum + (r.amount || 0),
    0,
  );
  const totalAmount = remittances.reduce(
    (sum, r) => sum + (r.amount || 0),
    0,
  );

  const timestamps = remittances
    .map((r) => new Date(r.createdAt).getTime())
    .filter((t) => Number.isFinite(t));
  const minTime = timestamps.length ? Math.min(...timestamps) : undefined;
  const maxTime = timestamps.length ? Math.max(...timestamps) : undefined;

  const centerMap = new Map<
    string,
    { remittances: number; confirmedAmount: number }
  >();
  remittances.forEach((r) => {
    const center = r.centerId as any;
    const centerName = center?.name || "Unknown";
    const prev = centerMap.get(centerName) ?? {
      remittances: 0,
      confirmedAmount: 0,
    };
    centerMap.set(centerName, {
      remittances: prev.remittances + 1,
      confirmedAmount:
        prev.confirmedAmount + (r.status === "paid" ? r.amount || 0 : 0),
    });
  });

  const centerBreakdown: RemittanceCenterBreakdown[] = Array.from(
    centerMap.entries(),
  )
    .map(([centerName, stats]) => ({
      centerName,
      remittances: stats.remittances,
      confirmedAmount: stats.confirmedAmount,
    }))
    .sort((a, b) => b.remittances - a.remittances);

  const rows: RemittanceReportRow[] = remittances.map((r) => {
    const coordinator = r.coordinatorId as any;
    const center = r.centerId as any;
    const coordinatorName =
      titleCaseName(
        [coordinator?.firstName, coordinator?.lastName]
          .filter(Boolean)
          .join(" "),
      ) || "Unknown";
    return {
      date: moment(r.createdAt).format("MM/DD/YYYY"),
      coordinator: coordinatorName,
      center: center?.name || "Unknown",
      method: r.method,
      amount: r.amount,
      amountFormatted: `$${(r.amount / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      status: r.status,
      description: r.description || "School fees remittance",
    };
  });

  const yearLabel = options.academicYear || "All Years";
  const centerLabel =
    centerBreakdown.length === 1
      ? centerBreakdown[0].centerName
      : options.centerId
        ? "Selected Center"
        : "All Centers";

  return {
    scopeLabel: `${yearLabel} — ${centerLabel}`,
    generatedAt: moment().format("MM/DD/YYYY, HH:mm"),
    totalRemittances,
    confirmedRemittances: confirmedList.length,
    pendingRemittances: pendingList.length,
    rejectedRemittances: rejectedList.length,
    totalConfirmedAmount,
    totalAmount,
    dateFrom: minTime ? moment(minTime).format("MM/DD/YYYY") : undefined,
    dateTo: maxTime ? moment(maxTime).format("MM/DD/YYYY") : undefined,
    centerBreakdown,
    remittances: rows,
  };
};
