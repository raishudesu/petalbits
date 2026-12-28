import { type ReactNode, useId } from "react";

type Choice = { id: string; name: string; swatch?: string; picture?: ReactNode };

/** Radio buttons shown as color swatches, pictures or text chips. */
export function ChoiceGroup({ label, choices, value, onChange }: {
  label: string;
  choices: Choice[];
  value: string;
  onChange: (id: string) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="micro-label mb-2">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {choices.map((choice) => (
          <label key={choice.id} className={choice.swatch ? "swatch" : "chip"} title={choice.name}
            style={choice.swatch ? { backgroundColor: choice.swatch } : undefined}>
            <input
              type="radio"
              name={name}
              value={choice.id}
              checked={choice.id === value}
              onChange={() => onChange(choice.id)}
              className="sr-only"
            />
            {choice.picture}
            <span className={choice.swatch ? "sr-only" : undefined}>{choice.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
