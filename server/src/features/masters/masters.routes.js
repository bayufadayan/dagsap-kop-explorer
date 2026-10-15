import { Router } from "express";
import { z } from "zod";
import { authenticate, authorize } from "../../middlewares/authenticate.js";
import { success } from "../../shared/http.js";
import { createMaster, listMasterRevisions, listMasters, updateMaster } from "./masters.service.js";
import { masterIdSchema, masterQuerySchema, masterTypeSchema, validateMasterBody } from "./masters.validation.js";

export const mastersRoutes = Router();
mastersRoutes.use(authenticate);

const revisionsQuerySchema = z.object({
  entity_type: z.enum(["account", "department", "pic_mapping"]).optional(),
  entity_id: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
}).strict();

mastersRoutes.get("/revisions", authorize("audit.view"), async (req, res) => {
  const result = await listMasterRevisions(req.actor, revisionsQuerySchema.parse(req.query));
  return res.json({ success: true, message: "Berhasil", data: result.rows, meta: { request_id: res.locals.requestId, page: result.page, limit: result.limit, total: result.total, total_pages: result.total_pages } });
});

mastersRoutes.get("/:type", authorize("explorer.view"), async (req, res) => {
  const type = masterTypeSchema.parse(req.params.type);
  const result = await listMasters(type, req.actor, masterQuerySchema.parse(req.query));
  return res.json({ success: true, message: "Berhasil", data: result.rows, meta: { request_id: res.locals.requestId, page: result.page, limit: result.limit, total: result.total, total_pages: result.total_pages } });
});

mastersRoutes.post("/:type", authorize("masters.manage"), async (req, res) => {
  const type = masterTypeSchema.parse(req.params.type);
  const data = await createMaster(type, req.actor, validateMasterBody(type, "create", req.body));
  return success(res, data, "Master berhasil ditambahkan", 201);
});

mastersRoutes.patch("/:type/:id", authorize("masters.manage"), async (req, res) => {
  const type = masterTypeSchema.parse(req.params.type);
  const result = await updateMaster(type, masterIdSchema.parse(req.params.id), req.actor, validateMasterBody(type, "update", req.body));
  return success(res, result, result.changed ? "Master berhasil diperbarui" : "Tidak ada perubahan");
});
