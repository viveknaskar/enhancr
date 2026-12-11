import React, { useId } from 'react';

interface Props {
  title: string;
  /** A control that belongs to the whole panel, such as an on/off switch. */
  accessory?: React.ReactNode;
  className?: string;
  children?: React.ReactNode;
}

export function Panel({ title, accessory, className = '', children }: Props) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`rounded-xl bg-panel p-4 ${className}`}>
      <div className="mb-3 flex min-h-7 items-center justify-between gap-3">
        <h2 id={id} className="text-sm font-semibold text-ink">{title}</h2>
        {accessory}
      </div>
      {children}
    </section>
  );
}
