import { ConsoleShell } from '@/components/console/console-shell'

export default function ConsoleLayout(props: { children: React.ReactNode }) {
  return <ConsoleShell>{props.children}</ConsoleShell>
}
