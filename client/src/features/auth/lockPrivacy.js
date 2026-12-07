export function isTemporaryWorkspace(workspaceOpen, path) {
  return !workspaceOpen || path === "/mode-sementara" || path === "/data-sementara";
}

export function shouldDiscardPrivateResponse(url, locked, currentEpoch, requestEpoch) {
  if (["/auth/csrf", "/auth/refresh", "/auth/lock-status", "/auth/activity", "/auth/unlock", "/access/redeem"].includes(url)) return false;
  return locked || currentEpoch !== requestEpoch;
}
