import type { SVGProps } from 'react'

/** One stroke weight and one grid for every glyph, so they sit evenly together. */
function Glyph({ children, ...rest }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const HomeIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M4 10.2 12 4l8 6.2V19a1 1 0 0 1-1 1h-4v-5.5H9V20H5a1 1 0 0 1-1-1z" />
  </Glyph>
)

export const ScanIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5M4 12h16" />
  </Glyph>
)

export const ReceiptIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M5 3.5h14v17l-2.3-1.6-2.3 1.6-2.4-1.6-2.3 1.6L7.4 19 5 20.5z" />
    <path d="M8.5 8h7M8.5 11.5h7M8.5 15h4" />
  </Glyph>
)

export const BellIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M18 15.5V11a6 6 0 1 0-12 0v4.5L4.5 18h15zM10 20.5a2.2 2.2 0 0 0 4 0" />
  </Glyph>
)

export const PlusIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M12 5v14M5 12h14" />
  </Glyph>
)

export const ChevronLeftIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M15 5l-7 7 7 7" />
  </Glyph>
)

export const ChevronRightIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M9 5l7 7-7 7" />
  </Glyph>
)

export const TrashIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Glyph>
)

export const PencilIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17zM14.5 7.5l2 2" />
  </Glyph>
)

export const ImageIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="2.5" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="m4.5 17 4.5-4.2 3.5 3 2.5-2.2 4.5 4" />
  </Glyph>
)

export const CameraIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M3.5 8.5A2 2 0 0 1 5.5 6.5h1.9l1.2-2h6.8l1.2 2h1.9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" />
    <circle cx="12" cy="13" r="3.4" />
  </Glyph>
)

export const RotateIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M20 11a8 8 0 1 0-1.2 5" />
    <path d="M20 5.5V11h-5.5" />
  </Glyph>
)

export const CheckIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Glyph>
)

export const BoltIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M13.5 3 5.5 13.5H11l-.5 7.5 8-10.5H13z" />
  </Glyph>
)

export const ShareIcon = (p: SVGProps<SVGSVGElement>) => (
  <Glyph {...p}>
    <path d="M12 15.5V4m0 0L8 8m4-4 4 4" />
    <path d="M5 14v4.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5V14" />
  </Glyph>
)
