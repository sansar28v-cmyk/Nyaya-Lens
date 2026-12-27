"use client";
import { Field, inputCls } from "./ui";
import { useI18n } from "@/lib/i18n";
import type { FieldDef } from "@/lib/profile-fields";

export function FieldInput({ def, value, onChange, error }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void; error?: string }) {
  const { lang } = useI18n();
  const label = lang === "ta" ? def.labelTa : def.label;
  const id = `f-${def.key}`;
  const str = value === undefined || value === null ? "" : String(value);
  let input;
  if (def.type === "number") {
    input = <input id={id} inputMode="decimal" className={inputCls} value={str} onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value)} placeholder={def.unit ? `(${def.unit})` : ""} aria-invalid={!!error} />;
  } else if (def.type === "boolean") {
    input = (
      <select id={id} className={inputCls} value={value === true ? "true" : value === false ? "false" : ""} onChange={(e) => onChange(e.target.value === "" ? undefined : e.target.value === "true")}>
        <option value="">— Not sure / skip —</option><option value="true">Yes</option><option value="false">No</option>
      </select>
    );
  } else {
    input = (
      <select id={id} className={inputCls} value={str} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">— Select —</option>
        {def.options!.map((o) => <option key={o.value} value={o.value}>{lang === "ta" ? o.labelTa : o.label}</option>)}
      </select>
    );
  }
  return <Field label={label} htmlFor={id}>{input}{error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}</Field>;
}
