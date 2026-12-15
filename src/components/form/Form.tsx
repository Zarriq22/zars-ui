"use client";

import {
  forwardRef,
  useId,
  type CSSProperties,
  type FormEvent,
  type FormHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cx } from "../../internal/cx.js";
import { FieldProvider } from "../../internal/FieldContext.js";

/* ---------- Form ---------- */

export interface FormProps
  extends Omit<FormHTMLAttributes<HTMLFormElement>, "onSubmit"> {
  /**
   * Dipanggil saat form valid dan di-submit. `values` diambil dari semua
   * elemen ber-`name` (Input, Select dengan `name`, dst.).
   * Kalau ada `name` yang sama lebih dari satu, nilai terakhir yang dipakai.
   */
  onSubmit?: (
    values: Record<string, FormDataEntryValue>,
    event: FormEvent<HTMLFormElement>
  ) => void | Promise<void>;

  /** Jumlah kolom grid (jadi 1 kolom di layar sempit). Default: 1 */
  columns?: 1 | 2 | 3 | 4;
}

export const Form = forwardRef<HTMLFormElement, FormProps>(function Form(
  { onSubmit, columns = 1, className, style, children, ...rest },
  ref
) {
  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!onSubmit) return;

    const values = Object.fromEntries(new FormData(e.currentTarget).entries());
    void onSubmit(values, e);
  };

  return (
    <form
      ref={ref}
      className={cx("ui-form", className)}
      style={{ "--ui-form-cols": columns, ...style } as CSSProperties}
      onSubmit={handleSubmit}
      {...rest}
    >
      {children}
    </form>
  );
});

/* ---------- Field ---------- */

export interface FieldProps {
  label?: ReactNode;
  /** Teks bantuan di bawah kontrol (disembunyikan saat ada `error`) */
  hint?: ReactNode;
  /** Pesan error. Kontrol di dalamnya otomatis tampil merah */
  error?: ReactNode;
  /** Tanda * di label dan atribut `required` pada kontrol */
  required?: boolean;
  /** Lebar dalam kolom grid Form (misal 2 di Form columns={2}) */
  span?: number;
  className?: string;
  /** Input, Select, atau kontrol lain */
  children: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  required = false,
  span,
  className,
  children,
}: FieldProps) {
  const id = `ui-field-${useId().replace(/:/g, "")}`;
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;

  const describedBy = error ? errorId : hint ? hintId : undefined;

  return (
    <div
      className={cx("ui-field", !!error && "is-invalid", className)}
      style={span ? { gridColumn: `span ${span}` } : undefined}
    >
      {label && (
        <label className="ui-field__label" htmlFor={id}>
          {label}
          {required && (
            <span className="ui-field__req" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </label>
      )}

      <FieldProvider value={{ id, invalid: !!error, required, describedBy }}>
        {children}
      </FieldProvider>

      {hint && !error && (
        <div id={hintId} className="ui-field__hint">
          {hint}
        </div>
      )}

      {error && (
        <div id={errorId} className="ui-field__error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}

/* ---------- FormActions ---------- */

export interface FormActionsProps extends HTMLAttributes<HTMLDivElement> {
  /** Default: "end" */
  align?: "start" | "end" | "between";
}

export function FormActions({
  align = "end",
  className,
  ...rest
}: FormActionsProps) {
  return (
    <div
      className={cx("ui-form__actions", `ui-form__actions--${align}`, className)}
      {...rest}
    />
  );
}
