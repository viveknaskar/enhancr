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
      className="inline-flex items-center justify-center h-7 coarse:h-11 coarse:-my-2"
    >
      <span className={`flex w-10 h-6 p-0.5 rounded-full border transition-colors ${checked ? 'bg-violet-600 border-violet-400 justify-end' : 'bg-white/10 border-slate-400 justify-start'}`}>
        <span className="h-full aspect-square rounded-full bg-white" />
      </span>
    </button>
  );
}
