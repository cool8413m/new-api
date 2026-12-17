import { AnalyticsTabs } from '@/features/console/analytics/analytics-ui'

export default function AnalyticsLayout(props: { children: React.ReactNode }) {
  return (
    <div>
      <AnalyticsTabs />
      {props.children}
    </div>
  )
}
