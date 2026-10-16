import { randomUUID } from "node:crypto";
import { db } from "../../config/database.js";
import { Router } from "express";
import { authenticate, authorize } from "../../middlewares/authenticate.js";
import { success } from "../../shared/http.js";
import { explorerFiltersSchema, optionsQuerySchema, reportIdSchema, reportQuerySchema, transactionsQuerySchema } from "./explorer.validation.js";
import { getOptions, getReport, getReports, getSummary, getTransaction, getTransactions } from "./explorer.service.js";
import { editTransaction, getTransactionRevisions } from "./transactionEdit.service.js";
import { editTransactionSchema, transactionHistoryQuerySchema } from "./transactionEdit.validation.js";
import { changeTransactionDeletion, getDeletedTransactions } from "./transactionTrash.service.js";
import { deletedTransactionsQuerySchema, transactionTrashActionSchema } from "./transactionTrash.validation.js";

export const explorerRoutes = Router();
explorerRoutes.use(authenticate, authorize("explorer.view"));
// Audit each share-link read, including filtered queries and detail requests.
explorerRoutes.use(async (req, res, next) => {
  if (req.actor.accessType !== "share" || req.method !== "GET") return next();
  try {
    await db.access_audit_logs.create({
      id: randomUUID(), event_type: "share.read", share_link_id: req.actor.shareLinkId,
      access_session_id: req.actor.accessSessionId, actor_label_snapshot: req.actor.actorLabel,
      after_data: { path: req.path }, request_id: res.locals.requestId, created_at: new Date()
    });
    next();
  } catch (error) { next(error); }
});

explorerRoutes.get("/reports", async (req, res) => {
  const data = await getReports(req.actor, reportQuerySchema.parse(req.query));
  return success(res, data);
});

explorerRoutes.get("/reports/:id", async (req, res) => {
  const data = await getReport(req.actor, reportIdSchema.parse(req.params.id));
  return success(res, data);
});

explorerRoutes.get("/transactions", async (req, res) => {
  const result = await getTransactions(req.actor, transactionsQuerySchema.parse(req.query));
  return res.json({ success: true, message: "Berhasil", data: result.data, meta: { request_id: res.locals.requestId, ...result.pagination } });
});

explorerRoutes.get("/transactions/:id", async (req, res) => {
  const data = await getTransaction(req.actor, reportIdSchema.parse(req.params.id));
  return success(res, data);
});

explorerRoutes.get("/explorer/summary", async (req, res) => {
  const data = await getSummary(req.actor, explorerFiltersSchema.parse(req.query));
  return success(res, data);
});

explorerRoutes.get("/explorer/options", async (req, res) => {
  const data = await getOptions(req.actor, optionsQuerySchema.parse(req.query));
  return success(res, data);
});

explorerRoutes.patch("/transactions/:id", authorize("transactions.edit"), async (req, res) => {
  const result = await editTransaction(req.actor, reportIdSchema.parse(req.params.id), editTransactionSchema.parse(req.body));
  return success(res, result, result.changed ? "Transaksi berhasil diperbarui" : "Tidak ada perubahan");
});

explorerRoutes.get("/transactions/:id/revisions", authorize("audit.view"), async (req, res) => {
  const result = await getTransactionRevisions(req.actor, reportIdSchema.parse(req.params.id), transactionHistoryQuerySchema.parse(req.query));
  return res.json({ success: true, message: "Berhasil", data: result.rows, meta: { request_id: res.locals.requestId, ...result.pagination } });
});

// Register before /transactions/:id so the fixed /transactions/trash path is not swallowed.
explorerRoutes.get("/transactions/trash/list", authorize("transactions.restore"), async (req, res) => {
  const result = await getDeletedTransactions(req.actor, deletedTransactionsQuerySchema.parse(req.query));
  return res.json({ success: true, message: "Berhasil", data: result.rows, meta: { request_id: res.locals.requestId, ...result.pagination } });
});

explorerRoutes.post("/transactions/:id/delete", authorize("transactions.delete"), async (req, res) => {
  return success(res, await changeTransactionDeletion(req.actor, reportIdSchema.parse(req.params.id), transactionTrashActionSchema.parse(req.body), "soft_delete"), "Transaksi dipindahkan ke Trash");
});

explorerRoutes.post("/transactions/:id/restore", authorize("transactions.restore"), async (req, res) => {
  return success(res, await changeTransactionDeletion(req.actor, reportIdSchema.parse(req.params.id), transactionTrashActionSchema.parse(req.body), "restore"), "Transaksi berhasil dipulihkan");
});
