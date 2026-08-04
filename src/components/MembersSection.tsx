import { useState } from 'react'
import type { Bill, Person, ReceiptItem, SplitMode } from '../types'
import { newId } from '../types'
import { formatMoney } from '../lib/money'
import type { SplitResult } from '../lib/split'
import { Avatar, Button, Card, Notice, SectionTitle, Segmented, TextButton, TextInput } from './ui'
import { PencilIcon, TrashIcon } from './icons'

const MODES = [
  { value: 'equal' as const, label: 'Split Equally' },
  { value: 'items' as const, label: 'Per Item' },
]

interface Props {
  bill: Bill
  split: SplitResult
  onPeopleChange: (people: Person[]) => void
  onItemsChange: (items: ReceiptItem[]) => void
  onSplitModeChange: (mode: SplitMode) => void
}

export function MembersSection({
  bill,
  split,
  onPeopleChange,
  onItemsChange,
  onSplitModeChange,
}: Props) {
  const { people, items, currency, splitMode } = bill
  // Members open themselves for editing while the list is empty, since there is
  // nothing to show until somebody has been added.
  const [editing, setEditing] = useState(people.length === 0)
  const [draftName, setDraftName] = useState('')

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

  return (
    <Card className="space-y-3">
      <SectionTitle
        action={
          people.length > 0 ? (
            <TextButton onClick={() => setEditing((v) => !v)}>
              <PencilIcon className="size-3.5" />
              {editing ? 'Done' : 'Change members'}
            </TextButton>
          ) : undefined
        }
      >
        Members
      </SectionTitle>

      {editing ? (
        <div className="space-y-2">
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
              className="shrink-0 px-5"
              disabled={!draftName.trim()}
              onClick={addPerson}
            >
              Add
            </Button>
          </div>
          {people.length === 0 ? (
            <p className="text-text-subtle text-sm">
              Add at least two people to work out who owes what.
            </p>
          ) : (
            <ul className="divide-border divide-y">
              {people.map((person) => (
                <li key={person.id} className="flex items-center gap-3 py-2">
                  <Avatar name={person.name} colorIndex={person.colorIndex} />
                  <span className="text-text min-w-0 flex-1 truncate text-sm">{person.name}</span>
                  <Button
                    size="sm"
                    variant="danger"
                    className="px-2"
                    aria-label={`Remove ${person.name}`}
                    onClick={() => removePerson(person.id)}
                  >
                    <TrashIcon className="size-4.5" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}

      {people.length > 0 ? (
        <>
          <Segmented
            label="How to split"
            value={splitMode}
            options={MODES}
            onChange={onSplitModeChange}
          />

          <p className="text-text-subtle text-xs">
            {splitMode === 'equal'
              ? 'Everything is divided evenly across everyone here.'
              : 'Tap the initials on each item above to say who ordered it.'}
          </p>

          <ul className="divide-border divide-y">
            {split.shares.map((share) => (
              <li key={share.person.id} className="flex items-center gap-3 py-2.5">
                <Avatar name={share.person.name} colorIndex={share.person.colorIndex} />
                <span className="text-text min-w-0 flex-1 truncate text-sm">
                  {share.person.name}
                </span>
                <span className="text-text tabular shrink-0 text-sm font-semibold">
                  {formatMoney(share.total, currency)}
                </span>
              </li>
            ))}
          </ul>

          {splitMode === 'items' && unassignedCount > 0 ? (
            <Notice tone="warn">
              {unassignedCount} item{unassignedCount === 1 ? '' : 's'} worth{' '}
              {formatMoney(split.unassignedTotal, currency)} {unassignedCount === 1 ? 'has' : 'have'}{' '}
              nobody attached, so {unassignedCount === 1 ? 'it is' : 'they are'} left out of the
              totals above.
            </Notice>
          ) : null}
        </>
      ) : null}
    </Card>
  )
}
