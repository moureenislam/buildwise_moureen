export class ApiError extends Error {
  constructor(message, status, fields = {}) {
    super(message)
    this.status = status
    this.fields = fields
  }
}

const UNREACHABLE = 'Cannot reach the server. Check that it is running, then try again.'

export async function api(method, path, body) {
  let response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: {
        'X-Requested-With': 'fetch',
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    })
  } catch {
    throw new ApiError(UNREACHABLE, 0)
  }
  if (response.status === 204) return null

  // A proxy that cannot reach Flask answers with something other than JSON.
  const data = await response.json().catch(() => undefined)
  if (data === undefined) throw new ApiError(UNREACHABLE, response.status)
  if (!response.ok) throw new ApiError(data.error, response.status, data.fields)
  return data
}
