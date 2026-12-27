import axios from 'axios'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function authErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const body: unknown = error.response?.data
    if (isRecord(body) && typeof body.message === 'string') return body.message
    if (isRecord(body) && isRecord(body.error) && typeof body.error.message === 'string') {
      return body.error.message
    }
    if (!error.response) {
      return 'Cannot reach the Chama authentication service. Check that the backend is running.'
    }
    return `Authentication request failed (${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'The authentication request failed. Please try again.'
}
