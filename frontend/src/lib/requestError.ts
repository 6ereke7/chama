import axios from 'axios'

/** The server's message when there is one. */
export function requestError(error: unknown): string {
  if (axios.isAxiosError<{ error?: { message?: string } }>(error)) {
    const message = error.response?.data?.error?.message
    if (message) return message
  }
  return error instanceof Error ? error.message : 'The request failed. Please try again.'
}
