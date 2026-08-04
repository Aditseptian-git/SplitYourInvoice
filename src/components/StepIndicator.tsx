import type { Step } from '../types'
import { cx } from '../lib/cx'
import { STEPS } from '../lib/steps'

export function StepIndicator({
  current,
  furthest,
  onJump,
}: {
  current: Step
  /** Steps beyond this one are not reachable yet. */
  furthest: Step
  onJump: (step: Step) => void
}) {
  const currentIndex = STEPS.findIndex((s) => s.id === current)
  const furthestIndex = STEPS.findIndex((s) => s.id === furthest)

  return (
    <nav aria-label="Progress" className="flex items-center gap-1.5">
      {STEPS.map((step, index) => {
        const reachable = index <= furthestIndex
        const active = index === currentIndex
        return (
          <button
            key={step.id}
            type="button"
            disabled={!reachable}
            aria-current={active ? 'step' : undefined}
            onClick={() => onJump(step.id)}
            className={cx(
              'flex-1 rounded-lg py-1.5 text-center text-xs font-medium transition-colors',
              active
                ? 'bg-accent text-accent-fg'
                : reachable
                  ? 'bg-surface-2 text-text-muted'
                  : 'bg-surface text-text-subtle/50',
            )}
          >
            {step.label}
          </button>
        )
      })}
    </nav>
  )
}
