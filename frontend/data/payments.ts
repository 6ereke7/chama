import type { Payment } from '../src/types/domain'

export const payments: Payment[] = [
  {
    id: 'payment-1001',
    orderId: 'order-pending-1001',
    txRef: 'CHAMA-DEMO-1001',
    amountSantim: 290_000,
    status: 'pending',
    verifiedAt: null,
  },
  {
    id: 'payment-1002',
    orderId: 'order-processing-1002',
    txRef: 'CHAMA-DEMO-1002',
    amountSantim: 325_000,
    status: 'verified',
    verifiedAt: '2026-12-20T10:20:00.000Z',
  },
  {
    id: 'payment-1006',
    orderId: 'order-paid-1006',
    txRef: 'CHAMA-DEMO-1006',
    amountSantim: 325_000,
    status: 'verified',
    verifiedAt: '2026-12-22T09:05:00.000Z',
  },
  {
    id: 'payment-1007',
    orderId: 'order-shipped-1007',
    txRef: 'CHAMA-DEMO-1007',
    amountSantim: 290_000,
    status: 'verified',
    verifiedAt: '2026-12-23T14:30:00.000Z',
  },
  {
    id: 'payment-1004',
    orderId: 'order-expired-1004',
    txRef: 'CHAMA-DEMO-1004',
    amountSantim: 355_000,
    status: 'failed',
    verifiedAt: null,
  },
]
