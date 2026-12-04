// Ask a JSON route of our API (same origin: /api/…). The session cookie goes with it, so the server
// knows who is asking. A failure throws RequestError with the server's code and a message to show.
export class RequestError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

const OFFLINE = 'Can’t reach the server. Check your connection and try again.'

async function request(path, init) {
  let res
  try {
    res = await fetch(`/api${path}`, { credentials: 'same-origin', ...init })
  } catch (err) {
    if (err.name === 'AbortError') throw err // we cancelled it ourselves: not a failure to show
    throw new RequestError(0, 'offline', OFFLINE)
  }
  // Our API always answers JSON. Anything else (a proxy's 502 with no backend behind it) is "offline".
  const data = await res.json().catch(() => null)
  if (!data) throw new RequestError(res.status, 'offline', OFFLINE)
  if (!res.ok) throw new RequestError(res.status, data.code ?? 'error', data.message ?? 'Something went wrong. Try again.')
  return data
}

export function getJson(path, { signal } = {}) {
  return request(path, { signal })
}

/** POST a body as JSON (the API refuses writes that are not JSON). */
export function postJson(path, body = {}, { signal } = {}) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
}

export function patchJson(path, body = {}, { signal } = {}) {
  return request(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
}

export function deleteJson(path, { signal } = {}) {
  return request(path, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
    signal,
  })
}
