import { Input } from "@/components/ui/input";
import { digitsToDisplay, displayToSeconds } from "@/lib/format";

interface Props {
  value: string;
  onChange: (display: string) => void;
  label: string;
}

/** Typ alleen cijfers: 1 0 5 3 3 → 1:05.33 (zoals een rekenmachine). */
export default function TimeInput({ value, onChange, label }: Props) {
  const invalid = value !== "" && displayToSeconds(value) === null;
  return (
    <div className="w-32">
      <Input
        aria-label={label}
        inputMode="numeric"
        autoComplete="off"
        placeholder="0:00.00"
        value={value}
        onChange={(e) => onChange(digitsToDisplay(e.target.value))}
        className={`text-right font-mono text-base ${invalid ? "border-destructive focus-visible:ring-destructive" : ""}`}
      />
      {invalid && <p className="text-xs text-destructive mt-1 text-right">Ongeldige tijd</p>}
    </div>
  );
}
