"use client";

import { useState } from "react";
import { btnSecondary, input } from "@/components/ui";
import { generatePassword } from "./types";

type Props = { value: string; onChange: (v: string) => void; label: string };

export default function PasswordField({ value, onChange, label }: Props) {
  const [show, setShow] = useState(false);

  return (
    <div>
      <label className="text-sm font-medium">
        {label} (required)
        <input
          required minLength={8} maxLength={100} autoComplete="new-password"
          type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          className={`${input} mt-1`}
        />
      </label>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
        <button type="button" onClick={() => setShow((s) => !s)} className="underline underline-offset-2">{show ? "Hide" : "Show"}</button>
        <button data-edits type="button" onClick={() => { onChange(generatePassword()); setShow(true); }} className={`${btnSecondary} min-h-9 px-3 text-sm`}>Generate password</button>
        <span className="text-ink-muted">At least 8 characters. Give it to the employee privately.</span>
      </div>
    </div>
  );
}
