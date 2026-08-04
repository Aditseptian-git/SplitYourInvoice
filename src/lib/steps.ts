import type { Step } from '../types'

export const STEPS: { id: Step; label: string }[] = [
  { id: 'scan', label: 'Scan' },
  { id: 'items', label: 'Items' },
  { id: 'assign', label: 'Assign' },
  { id: 'summary', label: 'Split' },
]

export const STEP_ORDER: Step[] = STEPS.map((s) => s.id)
