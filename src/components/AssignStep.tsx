import { useState } from 'react'
import type { Bill, Person, ReceiptItem } from '../types'
import { newId } from '../types'
import { formatMoney } from '../lib/money'
import { initialsOf, personStyle } from '../lib/people'
import { itemTotal } from '../lib/split'
import { cx } from '../lib/cx'
import { Button, Card, Notice, SectionTitle, TextInput } from './ui'

interface Props {
  bill: Bill
  onPeopleChange: (people: Person[]) => void
  onItemsChange: (items: ReceiptItem[]) => void
}

export function AssignStep({ bill, onPeopleChange, onItemsChange }: Props) {
  const [draftName, setDraftName] = useState('')
  const { people, items, currency } = bill

  const unassignedCount = items.filter((item) => item.assignedTo.length === 0).length

  function addPerson() {
    const name = draftName.trim()
    if (!name) return
    onPeopleChange([...people, { id: newId(), name, colorIndex: people.length }])
    setDraftName('')
  }

  function removePerson(id: string) {
    onPeopleChange(people.filter((person) => person.id !== id))
    onItemsChange(
      items.map((item) => ({ ...item, assignedTo: item.assignedTo.filter((p) => p !== id) })),
    )
  }

  function toggle(itemId: string, personId: string) {
    onItemsChange(
      items.map((item) => {
        if (item.id !== itemId) return item
        const assigned = item.assignedTo.includes(personId)
        return {
          ...item,
          assignedTo: assigned
            ? item.assignedTo.filter((p) => p !== personId)
            : [...item.assignedTo, personId],
        }
      }),
    )
  }

  function assignAll(itemId: string) {
    const everyone = people.map((p) => p.id)
    onItemsChange(
      items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              assignedTo: item.assignedTo.length === everyone.length ? [] : everyone,
            }
          : item,
      ),
    )
  }

  function shareEverything() {
    const everyone = people.map((p) => p.id)
    onItemsChange(items.map((item) => ({ ...item, assignedTo: everyone })))
  }

  return (
    <div className="space-y-5">
      <div>
        <SectionTitle hint={people.length > 0 ? `${people.length} people` : undefined}>
          Who is splitting
        </SectionTitle>
        <Card className="space-y-3">
          <div className="flex gap-2">
            <TextInput
              value={draftName}
              placeholder="Add a name"
              aria-label="Person name"
              autoComplete="off"
              onChange={(e) => setDraftName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addPerson()
                }
              }}
            />
            <Button
              variant="primary"
              size="sm"
              className="shrink-0 px-4"
              disabled={!draftName.trim()}
              onClick={addPerson}
            >
              Add
            </Button>
          </div>

          {people.length === 0 ? (
            <p className="text-text-subtle text-sm">
              Add at least two people, then tap their chips on each item.
            </p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {people.map((person) => (
                <li key={person.id}>
                  <span
                    style={personStyle(person.colorIndex)}
                    className="person-soft inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm"
                  >
                    {person.name}
                    <button
                      type="button"
                      onClick={() => removePerson(person.id)}
                      aria-label={`Remove ${person.name}`}
                      className="opacity-70 hover:opacity-100"
                    >
                      ×
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {people.length >= 2 ? (
        <div>
          <div className="flex items-center justify-between">
            <SectionTitle hint={unassignedCount > 0 ? `${unassignedCount} unassigned` : 'all set'}>
              Assign items
            </SectionTitle>
            <button
              type="button"
              onClick={shareEverything}
              className="text-text-muted hover:text-text mb-2 text-xs underline underline-offset-4 transition-colors"
            >
              Share everything
            </button>
          </div>

          <ul className="space-y-2">
            {items.map((item) => {
              const unassigned = item.assignedTo.length === 0
              return (
                <li
                  key={item.id}
                  className={cx('rounded-panel bg-surface border p-3', unassigned ? '' : 'border-border')}
                  style={
                    unassigned
                      ? { borderColor: 'color-mix(in oklch, var(--warning) 45%, transparent)' }
                      : undefined
                  }
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-text truncate text-sm font-medium">
                      {item.qty > 1 ? `${item.qty}× ` : ''}
                      {item.name || 'Unnamed item'}
                    </p>
                    <span className="text-text-muted tabular shrink-0 text-sm">
                      {formatMoney(itemTotal(item), currency)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {people.map((person) => {
                      const active = item.assignedTo.includes(person.id)
                      return (
                        <button
                          key={person.id}
                          type="button"
                          aria-pressed={active}
                          style={personStyle(person.colorIndex)}
                          onClick={() => toggle(item.id, person.id)}
                          className={cx(
                            'min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors',
                            active
                              ? 'person-solid'
                              : 'border-border bg-surface-2 text-text-subtle hover:bg-surface-3',
                          )}
                        >
                          {initialsOf(person.name)}
                        </button>
                      )
                    })}
                    <button
                      type="button"
                      onClick={() => assignAll(item.id)}
                      className="border-border-strong text-text-subtle hover:text-text-muted min-h-9 rounded-lg border border-dashed px-3 text-xs transition-colors"
                    >
                      All
                    </button>
                  </div>

                  {item.assignedTo.length > 1 ? (
                    <p className="text-text-subtle mt-2 text-[11px]">
                      {formatMoney(Math.floor(itemTotal(item) / item.assignedTo.length), currency)}{' '}
                      each across {item.assignedTo.length} people
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>

          {unassignedCount > 0 ? (
            <div className="mt-3">
              <Notice tone="warn">
                {unassignedCount} item{unassignedCount === 1 ? '' : 's'} still need someone attached
                before the split can be worked out.
              </Notice>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
