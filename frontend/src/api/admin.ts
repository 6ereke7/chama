import { apiClient } from './client'
import type { OrderStatus } from '../types/domain'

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

export async function getReport(days: number): Promise<Report> {
  const response = await apiClient.get<{ report: Report }>('/admin/reports', { params: { days } })
  return response.data.report
}

export async function uploadProductImage(file: File): Promise<string> {
  const form = new FormData()
  form.append('image', file)
  const response = await apiClient.post<{ url: string }>('/admin/uploads', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data.url
}
