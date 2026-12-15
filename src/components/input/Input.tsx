"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../internal/cx.js";
import { useFieldContext } from "../../internal/FieldContext.js";

export type InputSize = "sm" | "md" | "lg";

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Default: "md" */
  size?: InputSize;
  /** Tampilan error. Default: ikut <Field error=...> kalau ada */
  invalid?: boolean;
  /** Konten di kiri input (ikon, "Rp", dst.) */
  startAdornment?: ReactNode;
  /** Konten di kanan input (ikon, satuan, tombol kecil, dst.) */
  endAdornment?: ReactNode;
  /** className untuk pembungkus; className biasa dipakai di <input> */
  wrapperClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    size = "md",
    invalid,
    startAdornment,
    endAdornment,
    wrapperClassName,
    className,
    id,
    type = "text",
    required,
    disabled,
    "aria-describedby": describedBy,
    ...rest
  },
  ref
) {
  const field = useFieldContext();
  const isInvalid = invalid ?? field?.invalid ?? false;

  return (
    <div
      className={cx(
        "ui-input",
        `ui-input--${size}`,
        isInvalid && "is-invalid",
        disabled && "is-disabled",
        wrapperClassName
      )}
    >
      {startAdornment && <span className="ui-input__adorn">{startAdornment}</span>}

      <input
        ref={ref}
        id={id ?? field?.id}
        type={type}
        className={cx("ui-input__control", className)}
        required={required ?? field?.required}
        disabled={disabled}
        aria-invalid={isInvalid || undefined}
        aria-describedby={describedBy ?? field?.describedBy}
        {...rest}
      />

      {endAdornment && <span className="ui-input__adorn">{endAdornment}</span>}
    </div>
  );
});
