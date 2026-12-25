import type { DemoSession, User } from '../src/types/domain'

export const users: User[] = [
  {
    id: 'user-customer-1',
    name: 'Mekdes Bekele',
    email: 'mekdes@example.test',
    role: 'customer',
  },
  {
    id: 'user-customer-2',
    name: 'Dawit Alemu',
    email: 'dawit@example.test',
    role: 'customer',
  },
  {
    id: 'user-admin-1',
    name: 'Chama Store Admin',
    email: 'admin@example.test',
    role: 'admin',
  },
]

export const demoSessions: DemoSession[] = [
  { id: 'demo-session-customer', userId: 'user-customer-1' },
  { id: 'demo-session-customer-2', userId: 'user-customer-2' },
  { id: 'demo-session-admin', userId: 'user-admin-1' },
]
