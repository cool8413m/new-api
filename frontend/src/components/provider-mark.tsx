import { cn } from '@/lib/utils'

const tones = [
  'bg-[#e7f0ec] text-[#0f5c4d]',
  'bg-[#f4ecdf] text-[#8a6a35]',
  'bg-[#e7edf4] text-[#3e6b8e]',
  'bg-[#f2e8ea] text-[#8a5b6b]',
  'bg-[#ecefe2] text-[#5f6b35]',
  'bg-[#ecebe7] text-[#4b4f4a]',
]

function toneFor(name: string) {
  let hash = 0
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) % 997
  }
  return tones[hash % tones.length]
}

export function ProviderMark(props: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-8 shrink-0 place-items-center rounded-[7px] text-[11px] font-semibold',
        toneFor(props.name),
        props.className
      )}
    >
      {props.name.slice(0, 2).toUpperCase()}
    </span>
  )
}
