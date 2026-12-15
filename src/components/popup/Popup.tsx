"use client";

import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
} from "react";
import { cx } from "../../internal/cx.js";

export interface PopupProps {
  open: boolean;
  onClose: () => void;

  title?: ReactNode;
  children?: ReactNode;
  /** Area tombol di bawah (Simpan, Batal, dst.) */
  footer?: ReactNode;

  /** Lebar popup. Default: "md" */
  size?: "sm" | "md" | "lg" | "xl";

  /** Klik area gelap menutup popup. Default: true */
  closeOnBackdrop?: boolean;
  /** Tombol Esc menutup popup. Default: true */
  closeOnEsc?: boolean;
  /** Tombol ✕ di pojok kanan atas. Default: true */
  showCloseButton?: boolean;

  className?: string;
  bodyClassName?: string;
  /** Dipakai kalau tidak ada `title` */
  "aria-label"?: string;
}

export function Popup({
  open,
  onClose,
  title,
  children,
  footer,
  size = "md",
  closeOnBackdrop = true,
  closeOnEsc = true,
  showCloseButton = true,
  className,
  bodyClassName,
  "aria-label": ariaLabel,
}: PopupProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOnBackdrop = useRef(false);
  const titleId = `ui-popup-${useId().replace(/:/g, "")}`;

  // sinkronkan prop `open` dengan <dialog> bawaan browser
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (open && !dlg.open) {
      dlg.showModal();
      // elemen dengan data-autofocus mendapat fokus pertama
      dlg.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    } else if (!open && dlg.open) {
      dlg.close();
    }
  }, [open]);

  // kunci scroll halaman selama popup terbuka
  useEffect(() => {
    if (!open) return;

    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const onMouseDown = (e: MouseEvent<HTMLDialogElement>) => {
    pressedOnBackdrop.current = e.target === e.currentTarget;
  };

  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    // hanya jika tekan dan lepas sama-sama di area gelap
    // (drag seleksi teks yang berakhir di luar panel tidak menutup popup)
    if (
      closeOnBackdrop &&
      pressedOnBackdrop.current &&
      e.target === e.currentTarget
    ) {
      onClose();
    }
    pressedOnBackdrop.current = false;
  };

  return (
    <dialog
      ref={dialogRef}
      className={cx("ui-popup", `ui-popup--${size}`, className)}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : ariaLabel}
      onCancel={(e) => {
        // Esc: biar state `open` dari parent yang menentukan
        e.preventDefault();
        if (closeOnEsc) onClose();
      }}
      onMouseDown={onMouseDown}
      onClick={onClick}
    >
      {/* isi hanya dirender saat terbuka, jadi state form di dalamnya ter-reset */}
      {open && (
        <div className="ui-popup__panel">
          {(title || showCloseButton) && (
            <header className="ui-popup__header">
              <h2 id={titleId} className="ui-popup__title">
                {title}
              </h2>

              {showCloseButton && (
                <button
                  type="button"
                  className="ui-popup__close"
                  aria-label="Tutup"
                  onClick={onClose}
                >
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M2 2l8 8M10 2 2 10" />
                  </svg>
                </button>
              )}
            </header>
          )}

          <div className={cx("ui-popup__body", bodyClassName)}>{children}</div>

          {footer && <footer className="ui-popup__footer">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
