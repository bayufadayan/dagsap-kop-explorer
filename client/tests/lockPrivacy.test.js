import assert from "node:assert/strict";
import test from "node:test";

import { isTemporaryWorkspace, shouldDiscardPrivateResponse } from "../src/features/auth/lockPrivacy.js";

test("temporary mode includes both navigation paths and the in-app temporary view", () => {
  assert.equal(isTemporaryWorkspace(false, "/"), true);
  assert.equal(isTemporaryWorkspace(true, "/mode-sementara"), true);
  assert.equal(isTemporaryWorkspace(true, "/data-sementara"), true);
  assert.equal(isTemporaryWorkspace(true, "/"), false);
});

test("private responses started before a lock remain discarded after unlock", () => {
  assert.equal(shouldDiscardPrivateResponse("/explorer", false, 1, 0), true);
  assert.equal(shouldDiscardPrivateResponse("/explorer", true, 1, 1), true);
  assert.equal(shouldDiscardPrivateResponse("/explorer", false, 1, 1), false);
  assert.equal(shouldDiscardPrivateResponse("/auth/unlock", true, 1, 0), false);
  assert.equal(shouldDiscardPrivateResponse("/auth/lock-status", true, 1, 0), false);
  assert.equal(shouldDiscardPrivateResponse("/auth/me", true, 1, 0), true);
  assert.equal(shouldDiscardPrivateResponse("/auth/login", false, 2, 1), true);
});

test("locking and clearing the session invalidate earlier requests", async () => {
  const { useAuthStore } = await import("../src/stores/useAuthStore.js");
  const initial = useAuthStore.getState().lockEpoch;
  useAuthStore.getState().setLocked(true);
  assert.equal(useAuthStore.getState().lockEpoch, initial + 1);
  useAuthStore.getState().setLocked(true);
  assert.equal(useAuthStore.getState().lockEpoch, initial + 1);
  useAuthStore.getState().setLocked(false);
  assert.equal(useAuthStore.getState().lockEpoch, initial + 1);
  useAuthStore.getState().clear();
  assert.equal(useAuthStore.getState().lockEpoch, initial + 2);
});

test("a real API interceptor discards sensitive responses arriving after lock and unlock", async () => {
  const axios = (await import("axios")).default;
  const api = (await import("../src/api/client.js")).default;
  const { useAuthStore } = await import("../src/stores/useAuthStore.js");
  const originalAdapter = api.defaults.adapter;
  let resolveResponse;
  let signalStarted;
  const started = new Promise((resolve) => { signalStarted = resolve; });
  api.defaults.adapter = (config) => new Promise((resolve) => {
    resolveResponse = () => resolve({ config, data: { confidential: "private" }, status: 200, statusText: "OK", headers: {} });
    signalStarted();
  });
  try {
    useAuthStore.getState().setLocked(false);
    const pending = api.get("/transactions");
    await started;
    useAuthStore.getState().setLocked(true);
    useAuthStore.getState().setLocked(false);
    resolveResponse();
    await assert.rejects(pending, (error) => axios.isCancel(error));
  } finally {
    api.defaults.adapter = originalAdapter;
    useAuthStore.getState().clear();
  }
});

test("bootstrap rechecks status if the session locks between status and actor requests", async () => {
  const { readCurrentSession } = await import("../src/features/auth/sessionBootstrap.js");
  let checks = 0;
  const actor = { userId: "test" };
  const status = async () => ({ data: { data: ++checks === 1 ? { locked: false } : { locked: true, actor } } });
  const me = async () => { throw { response: { status: 423 } }; };
  assert.deepEqual(await readCurrentSession(status, me), { locked: true, actor });
  assert.equal(checks, 2);
});

test("bootstrap sees a lock from refresh instead of the original expired access error", async () => {
  const axios = (await import("axios")).default;
  const api = (await import("../src/api/client.js")).default;
  const { readCurrentSession } = await import("../src/features/auth/sessionBootstrap.js");
  const { useAuthStore } = await import("../src/stores/useAuthStore.js");
  const originalAdapter = api.defaults.adapter;
  const originalWindow = globalThis.window;
  globalThis.window = new EventTarget();
  const actor = { userId: "test" };
  let checks = 0;
  api.defaults.adapter = async (config) => {
    const locked = config.url === "/auth/refresh";
    const status = locked ? 423 : 401;
    const response = { status, data: { error: { code: locked ? "SESSION_LOCKED" : "UNAUTHENTICATED" } }, config, headers: {} };
    throw new axios.AxiosError("failed", undefined, config, undefined, response);
  };
  try {
    useAuthStore.getState().setLocked(false);
    const status = async () => ({ data: { data: ++checks === 1 ? { locked: false } : { locked: true, actor } } });
    assert.deepEqual(await readCurrentSession(status, () => api.get("/auth/me")), { locked: true, actor });
  } finally {
    api.defaults.adapter = originalAdapter;
    globalThis.window = originalWindow;
    useAuthStore.getState().clear();
  }
});
