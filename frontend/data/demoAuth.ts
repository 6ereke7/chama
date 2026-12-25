import { demoSessions, users } from './users'

export const demoSignInHint = `Demo accounts: ${demoSessions
  .map((session) => users.find((candidate) => candidate.id === session.userId)?.email)
  .filter(Boolean)
  .join(' or ')}. This frontend-only demo does not authenticate passwords; any non-empty password works.`
