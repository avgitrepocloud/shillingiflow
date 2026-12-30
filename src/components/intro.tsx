import { useState } from "react";
import { Button } from "@/components/ui/button";

const SLIDES = [
  { title: "Track every shilling, effortlessly", text: "Type “50 tomatoes” and it is filed. Your balance stays up to date." },
  { title: "Your money, in your control", text: "See savings, debts and business income side by side. Your bank is never connected." },
];

export function Intro({ onDone }: { onDone: (next: "signup" | "signin") => void }) {
  const [i, setI] = useState(0);
  const last = i === SLIDES.length - 1;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-[color:var(--color-gold)] p-8 text-[color:var(--color-gold-foreground)]">
      <div className="mx-auto w-full max-w-sm space-y-5">
        <h1 className="font-display text-4xl font-semibold leading-tight">{SLIDES[i].title}</h1>
        <p className="text-base">{SLIDES[i].text}</p>
        <div className="flex gap-2" aria-label={`Page ${i + 1} of ${SLIDES.length}`}>
          {SLIDES.map((s, n) => <span key={s.title} className={`h-1.5 rounded-full bg-current ${n === i ? "w-8" : "w-3 opacity-40"}`} />)}
        </div>
        <Button className="w-full rounded-full bg-[color:var(--color-background)] py-6 text-[color:var(--color-foreground)] hover:bg-[color:var(--color-card)]"
          onClick={() => (last ? onDone("signup") : setI(i + 1))}>{last ? "Get started" : "Next"}</Button>
        <button type="button" className="w-full text-center text-sm underline" onClick={() => onDone("signin")}>Already have an account? Log in</button>
      </div>
    </div>
  );
}
