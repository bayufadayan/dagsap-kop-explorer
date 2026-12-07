export async function readCurrentSession(getStatus, getActor) {
  const status = (await getStatus()).data.data;
  if (status.locked) return status;
  try {
    return { locked: false, actor: (await getActor()).data.data };
  } catch (error) {
    if (error.response?.status !== 423) throw error;
    return (await getStatus()).data.data;
  }
}
