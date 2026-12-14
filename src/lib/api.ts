export async function api(path: string, init: RequestInit = {}) {
  if (import.meta.env.MODE === 'pages') {
    const { browserRequest } = await import('./browser')
    return browserRequest(path, init)
  }
  return fetch(import.meta.env.BASE_URL + 'api/' + path.replace(/^\/+/, ''), init)
}
