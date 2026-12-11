interface Row {
  label: string;
  value: string;
  detail?: string;
}

/** Before-and-after facts about the image, shown at the top of a mode's panel. */
export function Summary({ rows }: { rows: Row[] }) {
  return (
    <dl className="mb-4 divide-y divide-line rounded-lg bg-field">
      {rows.map(({ label, value, detail }) => (
        <div key={label} className="flex items-baseline justify-between gap-3 px-3 py-2.5">
          <dt className="text-xs text-ink-2">{label}</dt>
          <dd className="text-right text-sm tabular-nums text-ink">
            {value}
            {detail && <span className="ml-2 text-xs text-ink-2">{detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
