export function isSessionIdle(session, now = new Date()) {
  if (session.access_type !== 'user') return false;
  return (
    now.getTime() - new Date(session.last_activity_at || session.created_at).getTime() >=
    1 * 60 * 1000 + 5000
  );
}
