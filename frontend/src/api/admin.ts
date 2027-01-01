import { apiClient } from './client'
import type { OrderStatus, PaymentStatus } from '../types/domain'

export interface SalesDay { date: string; revenueSantim: number; orders: number }

export interface Report {
  days: number
  daily: SalesDay[]
  current: { revenueSantim: number; orders: number; deliveryFeesSantim: number }
  previous: { revenueSantim: number; orders: number }
  topProducts: { name: string; pairs: number; revenueSantim: number }[]
  statusCounts: Partial<Record<OrderStatus, number>>
  lowStock: { productId: string; name: string; colour: string; size: number; available: number }[]
}

export interface AdminOrder {
  id: string
  userId: string
  status: OrderStatus
  totalSantim: number
  address: { line1: string; city: string; region: string }
  phone: string
  createdAt: string
  items: { variantId: string; quantity: number; unitPriceSantim: number; productName: string; colour: string; size: number }[]
  payment: { txRef: string; status: PaymentStatus } | null
}

export async function getReport(days: number): Promise<Report> {
  const response = await apiClient.get<{ report: Report }>('/admin/reports', { params: { days } })
  return response.data.report
}

export async function getAdminOrders(): Promise<AdminOrder[]> {
  const response = await apiClient.get<{ orders: AdminOrder[] }>('/admin/orders')
  return response.data.orders
}

export async function setAdminOrderStatus(id: string, status: OrderStatus): Promise<AdminOrder> {
  const response = await apiClient.patch<{ order: AdminOrder }>(`/admin/orders/${id}/status`, { status })
  return response.data.order
}

export async function uploadProductImage(file: File): Promise<string> {
  const form = new FormData()
  form.append('image', file)
  const response = await apiClient.post<{ url: string }>('/admin/uploads', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data.url
}
