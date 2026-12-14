import { describe, expect, it } from 'vitest'
import { formatCurrency, formatDateTime, formatNumber, formatShortDate } from './formatters'

describe('formatters', () => {
  it('formats numbers and currency in Italian locale', () => {
    expect(formatNumber(1234.5, 1)).toMatch(/1234,5/) 
    expect(formatCurrency(12.5)).toContain('12,50')
  })

  it('formats valid UTC dates and keeps invalid dates as placeholders', () => {
    expect(formatShortDate('2026-06-01T00:00:00Z')).toBe('01/06/2026')
    expect(formatDateTime('not-a-date')).toBe('—')
  })
})
