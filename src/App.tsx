import { useCallback, useEffect, useState } from 'react'
import { emptyBill, type Bill, type Tab, type View } from './types'
import type { ParsedReceipt } from './lib/parseReceipt'
import { preloadOcr } from './lib/ocr'
import { loadBills, saveBills } from './lib/storage'
import { HomeScreen } from './components/HomeScreen'
import { ScanScreen } from './components/ScanScreen'
import { SplitScreen } from './components/SplitScreen'
import { TabBar } from './components/TabBar'

export default function App() {
  const [bills, setBills] = useState<Bill[]>([])
  const [activeId, setActiveId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('home')
  const [view, setView] = useState<View>('home')
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const saved = loadBills()
    setBills(saved)
    // Someone who has never scanned anything has nothing to come home to.
    if (saved.length === 0) {
      setTab('scan')
      setView('scan')
    }
    setHydrated(true)
    // Start fetching the WASM core now so the first scan is not the slow one.
    preloadOcr()
  }, [])

  useEffect(() => {
    if (!hydrated) return
    saveBills(bills)
  }, [bills, hydrated])

  const openBill = useCallback((id: string) => {
    setActiveId(id)
    setView('split')
  }, [])

  const patchActive = useCallback(
    (changes: Partial<Bill>) => {
      if (!activeId) return
      setBills((current) =>
        current.map((bill) =>
          bill.id === activeId ? { ...bill, ...changes, updatedAt: Date.now() } : bill,
        ),
      )
    },
    [activeId],
  )

  const startBill = useCallback(
    (seed: Partial<Bill>) => {
      const bill: Bill = { ...emptyBill(), ...seed }
      setBills((current) => [bill, ...current])
      openBill(bill.id)
    },
    [openBill],
  )

  const handleScanned = useCallback(
    (parsed: ParsedReceipt, rawText: string) => {
      startBill({
        merchant: parsed.merchant,
        currency: parsed.currency,
        items: parsed.items,
        adjustments: parsed.adjustments,
        parsedSubtotal: parsed.subtotal,
        parsedTotal: parsed.total,
        rawText,
      })
    },
    [startBill],
  )

  const deleteActive = useCallback(() => {
    setBills((current) => current.filter((bill) => bill.id !== activeId))
    setActiveId(null)
    setView(tab)
  }, [activeId, tab])

  const switchTab = useCallback((next: Tab) => {
    setTab(next)
    setView(next)
    setActiveId(null)
  }, [])

  const activeBill = bills.find((bill) => bill.id === activeId) ?? null

  // A bill open on screen takes over the whole viewport; the tab bar belongs to
  // the two top-level destinations only.
  if (view === 'split' && activeBill) {
    return (
      <div className="mx-auto min-h-full max-w-lg">
        <SplitScreen
          bill={activeBill}
          onBack={() => {
            setActiveId(null)
            setView(tab)
          }}
          onPatch={patchActive}
          onDelete={deleteActive}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col">
      <div className="flex-1">
        {tab === 'home' ? (
          <HomeScreen bills={bills} onOpen={openBill} onScan={() => switchTab('scan')} />
        ) : (
          <ScanScreen onScanned={handleScanned} onManualEntry={() => startBill({})} />
        )}
      </div>
      <TabBar current={tab} onChange={switchTab} />
    </div>
  )
}
