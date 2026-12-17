import { cn } from '@/lib/utils'

export function AuroraBackground(props: { className?: string; beams?: boolean }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', props.className)}>
      <div className='aurora' />
      <div className='surface-grid grid-mask absolute inset-0 opacity-80' />
      <div className='absolute -left-24 top-16 size-72 rounded-full bg-[radial-gradient(circle,rgb(83_230_255/0.22),transparent_65%)] blur-3xl animate-float' />
      <div className='absolute right-0 top-0 size-80 rounded-full bg-[radial-gradient(circle,rgb(155_123_255/0.24),transparent_65%)] blur-3xl animate-drift' />
      <div className='absolute bottom-0 left-1/3 size-64 rounded-full bg-[radial-gradient(circle,rgb(255_106_213/0.14),transparent_65%)] blur-3xl animate-float [animation-delay:-3s]' />
      {props.beams ? (
        <>
          <div className='beam left-[12%] top-0 [animation-delay:-2s]' />
          <div className='beam left-[48%] top-0 [animation-delay:-4s]' />
          <div className='beam left-[82%] top-0 [animation-delay:-1s]' />
        </>
      ) : null}
    </div>
  )
}
