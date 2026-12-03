export function readDraft(id) {
  try {
    const draft = JSON.parse(sessionStorage.getItem('ticket-draft-' + id));
    return Array.isArray(draft?.seatIds) ? draft : { seatIds: [] };
  } catch {
    return { seatIds: [] };
  }
}

export function saveDraft(id, draft) {
  sessionStorage.setItem('ticket-draft-' + id, JSON.stringify(draft));
}
