import { Op } from "sequelize";
import { AppError } from "../../shared/AppError.js";
import { assertReportScope } from "../../middlewares/authenticate.js";
import * as explorerRepository from "./explorer.repository.js";

function decimalToCents(value) {
  const text = String(value ?? "0");
  if (!/^-?\d+(\.\d{1,2})?$/.test(text)) throw new Error("Nilai DECIMAL database tidak valid");
  const negative = text.startsWith("-");
  const [whole, cents = ""] = (negative ? text.slice(1) : text).split(".");
  const amount = BigInt(whole) * 100n + BigInt(cents.padEnd(2, "0"));
  return negative ? -amount : amount;
}

function centsToDecimal(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  return `${negative ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
}

function serializeTransaction(model, actor) {
  const row = model.toJSON();
  return {
    id: row.id,
    report: row.report,
    transaction_date: row.transaction_date,
    period: row.period,
    record_type: row.record_type,
    pic_name: row.pic_name,
    department: row.department_id ? { id: row.department_id, name: row.department_name_snapshot || row.department?.name || "-" } : null,
    account: row.account_id ? { id: row.account_id, code: row.account_code_snapshot || row.account?.code || "", name: row.account_name_snapshot || row.account?.name || "" } : null,
    description: row.description,
    reference_no: row.reference_no,
    debit: String(row.debit),
    credit: String(row.credit),
    reported_balance: row.reported_balance === null ? null : String(row.reported_balance),
    version: row.version,
    origin_import_batch: row.origin_import_batch ? {
      id: row.origin_import_batch.id, label: actor.permissions.includes("imports.history.view") ? row.origin_import_batch.filename : "Import",
      color: row.origin_import_batch.color
    } : null,
    updated_at: row.updated_at,
    created_at: row.created_at
  };
}

async function resolveReportWhere(actor, filters) {
  const reportWhere = {};
  if (actor.scopeType === "report") reportWhere.id = actor.scopeReportId;
  if (filters.report_id) {
    assertReportScope(actor, filters.report_id);
    reportWhere.id = filters.report_id;
  }
  if (filters.year) reportWhere.year = filters.year;
  if (filters.month) reportWhere.month = filters.month;
  if (Object.keys(reportWhere).length === 0) return {};
  const reports = await explorerRepository.findReports(reportWhere);
  return { report_id: { [Op.in]: reports.map((item) => item.id) } };
}

async function buildTransactionWhere(actor, filters) {
  const reportScope = await resolveReportWhere(actor, filters);
  const where = { deleted_at: null, ...reportScope };
  if (filters.period) where.period = filters.period;
  if (filters.department_id) where.department_id = filters.department_id;
  if (filters.account_id) where.account_id = filters.account_id;
  if (filters.record_type) where.record_type = filters.record_type;
  if (filters.date_from || filters.date_to) {
    where.transaction_date = {};
    if (filters.date_from) where.transaction_date[Op.gte] = filters.date_from;
    if (filters.date_to) where.transaction_date[Op.lte] = filters.date_to;
  }
  if (filters.q) {
    const term = `%${filters.q.replace(/[\\%_]/g, "\\$&")}%`;
    where[Op.or] = ["pic_name", "description", "reference_no", "account_code_snapshot", "account_name_snapshot", "department_name_snapshot"].map((column) => ({
      [column]: { [Op.like]: term }
    }));
  }
  return where;
}

export async function getReports(actor, filters) {
  const where = {};
  if (actor.scopeType === "report") where.id = actor.scopeReportId;
  if (filters.year) where.year = filters.year;
  if (filters.month) where.month = filters.month;
  return explorerRepository.findReports(where);
}

export async function getReport(actor, reportId) {
  assertReportScope(actor, reportId);
  const report = await explorerRepository.findReport({ id: reportId });
  if (!report) throw new AppError("Laporan tidak ditemukan", 404, "REPORT_NOT_FOUND");
  return report;
}

export async function getTransactions(actor, filters) {
  const where = await buildTransactionWhere(actor, filters);
  const { count, rows } = await explorerRepository.findTransactions(where, filters.page, filters.limit, filters.sort_by, filters.sort_order);
  return {
    data: rows.map((row) => serializeTransaction(row, actor)),
    pagination: { page: filters.page, limit: filters.limit, total: count, total_pages: Math.ceil(count / filters.limit) }
  };
}

export async function getTransaction(actor, transactionId) {
  const where = { id: transactionId, deleted_at: null };
  if (actor.scopeType === "report") where.report_id = actor.scopeReportId;
  const transaction = await explorerRepository.findTransaction(where);
  if (!transaction) throw new AppError("Transaksi tidak ditemukan", 404, "TRANSACTION_NOT_FOUND");
  return serializeTransaction(transaction, actor);
}

export async function getSummary(actor, filters) {
  const where = await buildTransactionWhere(actor, filters);
  if (filters.record_type === "opening_balance") {
    return { transaction_count: 0, total_debit: "0.00", total_credit: "0.00", net_movement: "0.00" };
  }
  const totals = await explorerRepository.summarize(where);
  const debit = decimalToCents(totals?.total_debit);
  const credit = decimalToCents(totals?.total_credit);
  return {
    transaction_count: Number(totals?.transaction_count || 0),
    total_debit: centsToDecimal(debit),
    total_credit: centsToDecimal(credit),
    net_movement: centsToDecimal(debit - credit)
  };
}

export async function getOptions(actor, filters) {
  const reportWhere = await resolveReportWhere(actor, filters);
  return explorerRepository.findFilterOptions({ deleted_at: null, ...reportWhere });
}
