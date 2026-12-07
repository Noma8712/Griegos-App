"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { useId } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost";
const BTN: Record<Variant, string> = {
  primary:
    "bg-accent text-black disabled:bg-surface disabled:text-faint",
  secondary: "border border-line text-text font-semibold disabled:text-faint",
  ghost: "text-muted",
};
const BTN_BASE =
  "inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] px-4 font-display text-base font-bold transition-opacity active:opacity-80 disabled:cursor-not-allowed";

export function Button({
  variant = "primary",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...props} className={cx(BTN_BASE, BTN[variant], className)} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  children,
}: {
  href: string;
  variant?: Variant;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cx(BTN_BASE, BTN[variant])}>
      {children}
    </Link>
  );
}

export function Field({
  label,
  hint,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-text">
        {label}
      </label>
      <input
        id={id}
        {...props}
        className="min-h-[52px] rounded-xl border border-line bg-surface-2 px-4 text-base text-text placeholder:text-faint focus:border-[1.5px] focus:border-accent focus:outline-none"
      />
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Segmentado: activo = lima + negro; inactivo = surface-2 + borde + muted. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-text">{label}</legend>
      <div className="flex gap-2">
        {options.map((o) => {
          const active = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.id)}
              className={cx(
                "min-h-[44px] flex-1 rounded-xl px-3 text-sm font-semibold",
                active ? "bg-accent text-black" : "border border-line bg-surface-2 text-muted",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Chip multi-select: activo = borde + texto lima, fondo transparente. */
export function Chip({
  active,
  onClick,
  children,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "min-h-[44px] rounded-[20px] border px-4 text-sm font-medium disabled:opacity-40",
        active ? "border-accent text-accent" : "border-line text-muted",
      )}
    >
      {children}
    </button>
  );
}

export function ProgressBar({ step, total }: { step: number; total: number }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={step}
      aria-label={`Paso ${step} de ${total}`}
      className="h-1.5 w-full overflow-hidden rounded-full bg-surface"
    >
      <div className="h-full bg-accent transition-all" style={{ width: `${(step / total) * 100}%` }} />
    </div>
  );
}

export function Wordmark({ size = "lg" }: { size?: "lg" | "sm" }) {
  return (
    <span className={cx("font-epic tracking-[0.12em] text-text", size === "lg" ? "text-5xl" : "text-2xl")}>
      GRIEGOS<span className="ml-1 align-super text-[0.35em] tracking-normal text-accent">App</span>
    </span>
  );
}
