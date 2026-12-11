interface Option<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  /** Names the group for screen readers. */
  label: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

/** A row of mutually exclusive choices, each a button that reports whether it is pressed. */
export function Segmented<T extends string>({ label, options, value, onChange, className = '' }: Props<T>) {
  return (
    <div role="group" aria-label={label} className={`flex gap-0.5 rounded-lg bg-raised p-0.5 ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className="flex-1 h-8 px-2 sm:px-3 rounded-md text-sm font-medium whitespace-nowrap text-ink-2 hover:text-ink transition-colors aria-pressed:bg-selected aria-pressed:text-ink aria-pressed:shadow-sm"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
