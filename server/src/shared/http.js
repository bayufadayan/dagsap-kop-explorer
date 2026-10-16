export function success(res, data = null, message = 'Berhasil', status = 200) {
  return res
    .status(status)
    .json({ success: true, message, data, meta: { request_id: res.locals.requestId } });
}
