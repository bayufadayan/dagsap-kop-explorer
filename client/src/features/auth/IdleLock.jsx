import "./IdleLock.css";

import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import api, { getLockStatus, noteSessionUnlocked } from "../../api/client";
import { useAuthStore } from "../../stores/useAuthStore";
import { isTemporaryWorkspace } from "./lockPrivacy";

export default function IdleLock({ children }) {
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();
  const locked = useAuthStore((state) => state.locked);
  const temporaryMode = useAuthStore((state) => state.temporaryMode);
  const protectWorkspace = locked && !temporaryMode && user?.accessType === "user";
  const setLocked = useAuthStore((state) => state.setLocked);
  const dialog = useRef(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [connectionError, setConnectionError] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!dialog.current) return;
    if (protectWorkspace && !dialog.current.open) dialog.current.showModal();
    if (!protectWorkspace && dialog.current.open) dialog.current.close();
  }, [protectWorkspace]);

  useLayoutEffect(() => {
    if (!locked) return;
    queryClient.cancelQueries();
    queryClient.clear();
  }, [locked, queryClient]);

  useEffect(() => {
    if (
      user?.accessType !== "user" ||
      temporaryMode ||
      isTemporaryWorkspace(true, window.location.pathname)
    )
      return undefined;
    const key = `kop-idle-${user.accessSessionId}`;
    let lastActivity = 0;
    let sent = 0;
    let published = 0;
    let trailing;
    let closed = false;
    let checking = false;
    let generation = 0;
    let connectionBlocked = false;
    const publish = (value) => {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* Other tabs will check with the server. */
      }
    };
    const checkStatus = async () => {
      if (checking) return;
      checking = true;
      const started = generation;
      try {
        let response;
        try {
          response = await getLockStatus();
        } catch (err) {
          if (err.response?.status !== 401) throw err;
          await new Promise((resolve) => window.setTimeout(resolve, 100));
          response = await getLockStatus();
        }
        if (closed || started !== generation) return;
        const status = response.data.data;
        const serverAge = Math.max(
          0,
          new Date(status.server_time) - new Date(status.last_activity_at),
        );
        lastActivity = Math.max(lastActivity, Date.now() - serverAge);
        if (status.locked) {
          generation += 1;
          connectionBlocked = false;
          setConnectionError(false);
          setLocked(true);
          publish({ type: "locked", at: Date.now() });
        } else if (connectionBlocked) {
          connectionBlocked = false;
          setConnectionError(false);
          setLocked(false);
          queryClient.invalidateQueries();
        } else if (!useAuthStore.getState().locked) {
          publish({ type: "activity", at: lastActivity });
        }
      } catch (err) {
        if (!closed && started === generation) {
          connectionBlocked = err.response?.status !== 401;
          setConnectionError(connectionBlocked);
          setSessionExpired(!connectionBlocked);
          setLocked(true);
        }
      } finally {
        checking = false;
      }
    };
    const sendActivity = async () => {
      trailing = undefined;
      if (useAuthStore.getState().locked || closed) return;
      sent = Date.now();
      try {
        await api.post("/auth/activity");
      } catch (err) {
        if (err.response?.status === 401) checkStatus();
      }
    };
    const activity = () => {
      if (useAuthStore.getState().locked || document.visibilityState !== "visible") return;
      lastActivity = Date.now();
      if (lastActivity - published >= 250) {
        publish({ type: "activity", at: lastActivity });
        published = lastActivity;
      }
      if (lastActivity - sent >= 2000) sendActivity();
      else if (!trailing) trailing = window.setTimeout(sendActivity, 2000 - (lastActivity - sent));
    };
    const storage = (event) => {
      if (event.key !== key || !event.newValue) return;
      try {
        const message = JSON.parse(event.newValue);
        if (message.type === "activity") lastActivity = Math.max(lastActivity, message.at);
        if (message.type === "locked") {
          generation += 1;
          setLocked(true);
        }
        if (message.type === "unlocked") {
          noteSessionUnlocked();
          const started = ++generation;
          lastActivity = Date.now();
          getLockStatus()
            .then((response) => {
              if (!closed && started === generation && !response.data.data.locked) {
                setSessionExpired(false);
                setConnectionError(false);
                setLocked(false);
                queryClient.invalidateQueries();
              }
            })
            .catch(() => {});
        }
      } catch {
        /* Ignore malformed messages from other tabs. */
      }
    };
    const lock = () => {
      generation += 1;
      connectionBlocked = false;
      setConnectionError(false);
      setLocked(true);
      publish({ type: "locked", at: Date.now() });
    };
    const unlocked = () => {
      generation += 1;
      connectionBlocked = false;
      lastActivity = Date.now();
    };
    const visibility = () => {
      if (document.visibilityState === "visible") checkStatus();
    };
    const events = ["pointermove", "pointerdown", "keydown", "touchstart", "scroll", "wheel"];
    events.forEach((name) => window.addEventListener(name, activity, { passive: true }));
    window.addEventListener("storage", storage);
    window.addEventListener("kop-session-locked", lock);
    window.addEventListener("kop-session-unlocked", unlocked);
    document.addEventListener("visibilitychange", visibility);
    const timer = window.setInterval(() => {
      if (!useAuthStore.getState().locked && lastActivity && Date.now() - lastActivity >= 10 * 60 * 1000) {
        checkStatus();
      }
      if (connectionBlocked && useAuthStore.getState().locked) checkStatus();
    }, 1000);
    checkStatus();
    return () => {
      closed = true;
      window.clearInterval(timer);
      window.clearTimeout(trailing);
      events.forEach((name) => window.removeEventListener(name, activity));
      window.removeEventListener("storage", storage);
      window.removeEventListener("kop-session-locked", lock);
      window.removeEventListener("kop-session-unlocked", unlocked);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [temporaryMode, user?.accessSessionId, user?.accessType, setLocked, queryClient]);

  async function unlock(event) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const request = () => api.post("/auth/unlock", { password });
      await (navigator.locks ? navigator.locks.request("kop-session-refresh", request) : request());
      noteSessionUnlocked();
      setPassword("");
      setSessionExpired(false);
      window.dispatchEvent(new Event("kop-session-unlocked"));
      setLocked(false);
      setConnectionError(false);
      queryClient.invalidateQueries();
      try {
        localStorage.setItem(
          `kop-idle-${user.accessSessionId}`,
          JSON.stringify({ type: "unlocked", at: Date.now() }),
        );
      } catch {
        /* Other tabs can refresh their status. */
      }
    } catch (err) {
      const code = err.response?.data?.error?.code;
      if (["SESSION_EXPIRED", "ACCESS_REVOKED", "UNAUTHENTICATED"].includes(code))
        setSessionExpired(true);
      else
        setError(
          code === "INVALID_CREDENTIALS"
            ? "Password salah."
            : "Tidak dapat membuka kunci. Periksa koneksi dan coba lagi.",
        );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {!protectWorkspace && children}
      <dialog ref={dialog} className="idle-lock" onCancel={(event) => event.preventDefault()}>
        <div className="idle-lock-dummy" aria-hidden="true">
          <div className="idle-lock-dummy-bar"><i /><i /><i /></div>
          <div className="idle-lock-dummy-heading" />
          <div className="idle-lock-dummy-table"><i /><i /><i /><i /><i /></div>
        </div>
        <form className="idle-lock-panel" onSubmit={unlock}>
          <LockKeyhole size={28} aria-hidden="true" />
          <h1>Layar terkunci</h1>
          <p>
            {sessionExpired
              ? "Sesi sudah berakhir. Muat ulang untuk masuk kembali; perubahan yang belum disimpan akan hilang."
              : "Masukkan password untuk melanjutkan pekerjaan."}
          </p>
          {connectionError && (
            <p className="idle-lock-error" role="status">
              Koneksi terputus. Memeriksa ulang koneksi...
            </p>
          )}
          {!sessionExpired && (
            <>
              <label htmlFor="idle-lock-password">Password</label>
              <input
                id="idle-lock-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {error && (
                <p className="idle-lock-error" role="alert">
                  {error}
                </p>
              )}
              <button className="btn btn-kop" type="submit" disabled={pending}>
                {pending ? "Memeriksa..." : "Buka kunci"}
              </button>
            </>
          )}
          {sessionExpired && (
            <button className="btn btn-kop" type="button" onClick={() => window.location.reload()}>
              Muat ulang dan masuk
            </button>
          )}
        </form>
      </dialog>
    </>
  );
}
