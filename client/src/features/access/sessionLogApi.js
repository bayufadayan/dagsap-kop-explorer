import api from '../../api/client.js';

export async function getSessionEvents({ page, limit, search, event, range }) {
  const response = await api.get('/auth/session-events', {
    params: { page, limit, search, event, range },
  });
  return response.data.data;
}
