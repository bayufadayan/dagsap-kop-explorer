import { Router } from "express";
import { z } from "zod";
import { db } from "../../config/database.js";
import { AppError } from "../../shared/AppError.js";
import { success } from "../../shared/http.js";
import { createSession, hashToken, isLinkUsable, readPermissions } from "./session.service.js";

export const accessRoutes = Router();
const redeemSchema = z.object({ token: z.string().min(32).max(512) });
accessRoutes.post("/redeem", async (req, res) => {
  const body = redeemSchema.parse(req.body);
  const link = await db.share_links.findOne({ where: { token_hash: hashToken(body.token) } });
  const permissions = link ? await readPermissions("share", link.id) : [];
  if (!isLinkUsable(link, permissions)) throw new AppError("Tautan tidak valid atau sudah tidak aktif", 401, "INVALID_SHARE_LINK");
  await createSession("share", link.id, res);
  await link.update({ last_used_at: new Date(), updated_at: new Date() });
  return success(res, { recipient_label: link.recipient_label }, "Akses berhasil diberikan");
});
