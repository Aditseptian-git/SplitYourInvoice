import type { Tab } from '../types'
import { cx } from '../lib/cx'
import { HomeIcon, ScanIcon } from './icons'

const TABS: { id: Tab; label: string; Icon: typeof HomeIcon }[] = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'scan', label: 'Scan', Icon: ScanIcon },
]

export function TabBar({ current, onChange }: { current: Tab; onChange: (tab: Tab) => void }) {
  return (
    <nav className="pb-safe sticky bottom-0 z-10 px-4 pt-2 pb-2">
      <div className="rounded-panel bg-surface shadow-panel flex gap-1 p-1.5">
        {TABS.map(({ id, label, Icon }) => {
          const active = id === current
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onChange(id)}
              className={cx(
                'flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full text-[13px] font-medium transition-colors',
                active ? 'bg-accent text-accent-fg' : 'text-text-muted hover:bg-surface-2',
              )}
            >
              <Icon className="size-[18px]" />
              {label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
