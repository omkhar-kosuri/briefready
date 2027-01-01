type Props = { feature: string; consequence: string; scope: string; status: string }

/** Shows what an extra wish means for the work. It never names days or prices. */
export function Consequence({ feature, consequence, scope, status }: Props) {
  return (
    <dl className="consequence">
      <dt>Feature</dt>
      <dd>{feature}</dd>
      <dt>Consequence</dt>
      <dd>{consequence}</dd>
      <dt>Scope</dt>
      <dd>{scope}</dd>
      <dt>Status</dt>
      <dd>{status}</dd>
    </dl>
  )
}
