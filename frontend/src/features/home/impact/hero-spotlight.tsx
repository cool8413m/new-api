'use client'

import { useEffect, useRef } from 'react'

export function HeroSpotlight() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    const parent = element?.parentElement
    if (!element || !parent) return

    function onMove(event: PointerEvent) {
      const rect = parent!.getBoundingClientRect()
      element!.style.setProperty('--x', `${event.clientX - rect.left}px`)
      element!.style.setProperty('--y', `${event.clientY - rect.top}px`)
    }

    parent.addEventListener('pointermove', onMove)
    return () => parent.removeEventListener('pointermove', onMove)
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden
      className='pointer-events-none absolute inset-0 z-[1] hidden opacity-70 transition-opacity duration-500 lg:block'
      style={{
        background:
          'radial-gradient(520px circle at var(--x, 55%) var(--y, 35%), color-mix(in oklab, var(--accent) 13%, transparent), transparent 65%)',
      }}
    />
  )
}
