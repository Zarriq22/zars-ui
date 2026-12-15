import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cx } from "../../internal/cx.js";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Default: "primary" */
  variant?: ButtonVariant;
  /** Default: "md" */
  size?: ButtonSize;
  /** Tampilkan spinner dan nonaktifkan tombol */
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "primary",
    size = "md",
    loading = false,
    leftIcon,
    rightIcon,
    fullWidth = false,
    className,
    disabled,
    // default "button" supaya tidak men-submit form tanpa sengaja
    type = "button",
    children,
    ...rest
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cx(
        "ui-btn",
        `ui-btn--${variant}`,
        `ui-btn--${size}`,
        fullWidth && "ui-btn--full",
        loading && "is-loading",
        className
      )}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <span className="ui-btn__spinner" aria-hidden="true" />
      ) : (
        leftIcon && <span className="ui-btn__icon">{leftIcon}</span>
      )}
      {children !== undefined && children !== null && (
        <span className="ui-btn__label">{children}</span>
      )}
      {rightIcon && !loading && <span className="ui-btn__icon">{rightIcon}</span>}
    </button>
  );
});
