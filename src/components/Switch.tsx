interface SwitchProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
}

export function Switch({ label, checked, onToggle }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="inline-flex h-7 items-center justify-center coarse:-my-2 coarse:h-11"
    >
      <span className={`flex h-6 w-10 rounded-full p-0.5 transition-colors ${checked ? 'justify-end bg-accent' : 'justify-start bg-selected'}`}>
        <span className={`aspect-square h-full rounded-full ${checked ? 'bg-accent-ink' : 'bg-ink'}`} />
      </span>
    </button>
  );
}
