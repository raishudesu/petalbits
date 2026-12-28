import { useState } from "react";
import { chooseName } from "../game/farm-store";
import { FIRST_WORDS, SECOND_WORDS } from "../game/names";

const pick = (words: readonly string[]) => words[Math.floor(Math.random() * words.length)];

export function NameForm() {
  const [first, setFirst] = useState(() => pick(FIRST_WORDS));
  const [second, setSecond] = useState(() => pick(SECOND_WORDS));
  const select = (label: string, words: readonly string[], value: string, onChange: (word: string) => void) => (
    <label className="grid gap-1 text-sm">
      {label}
      <select className="field" value={value} onChange={(event) => onChange(event.target.value)}>
        {words.map((word) => <option key={word}>{word}</option>)}
      </select>
    </label>
  );
  return (
    <section className="grid gap-4">
      <p className="text-sm">Choose the name other players see. You keep it for good. If somebody has it already, yours gets a number.</p>
      <div className="grid grid-cols-2 gap-3">
        {select("First word", FIRST_WORDS, first, setFirst)}
        {select("Second word", SECOND_WORDS, second, setSecond)}
      </div>
      <p className="text-center font-pixel text-xl">{first} {second}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-quiet" onClick={() => { setFirst(pick(FIRST_WORDS)); setSecond(pick(SECOND_WORDS)); }}>Surprise me</button>
        <button type="button" className="btn" onClick={() => chooseName(first, second)}>Keep this name</button>
      </div>
    </section>
  );
}
