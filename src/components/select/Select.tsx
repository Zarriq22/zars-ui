"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { cx } from "../../internal/cx.js";
import { useFieldContext } from "../../internal/FieldContext.js";

export type SelectValue = string | number;

export interface SelectOption {
  value: SelectValue;
  label: string;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];

  /** Controlled. Pakai `null` untuk "belum memilih" */
  value?: SelectValue | null;
  /** Uncontrolled */
  defaultValue?: SelectValue | null;
  onChange?: (value: SelectValue | null, option: SelectOption | null) => void;

  placeholder?: string;
  /** Kotak cari di dalam daftar */
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Tombol ✕ untuk mengosongkan pilihan */
  clearable?: boolean;
  emptyText?: string;

  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  size?: "sm" | "md" | "lg";

  /** Kalau diisi, nilai ikut terkirim saat form di-submit */
  name?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
}

function filterOptions(options: SelectOption[], query: string): SelectOption[] {
  const q = query.trim().toLowerCase();
  return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
}

/** Cari indeks opsi aktif berikutnya (melewati yang disabled), berputar di ujung */
function nextEnabled(list: SelectOption[], from: number, dir: 1 | -1): number {
  if (list.length === 0) return -1;

  let i = from;
  for (let n = 0; n < list.length; n++) {
    i = (i + dir + list.length) % list.length;
    if (!list[i].disabled) return i;
  }
  return -1;
}

export function Select({
  options,
  value,
  defaultValue = null,
  onChange,
  placeholder = "Pilih...",
  searchable = false,
  searchPlaceholder = "Cari...",
  clearable = false,
  emptyText = "Tidak ada pilihan",
  disabled = false,
  invalid,
  required,
  size = "md",
  name,
  id,
  className,
  "aria-label": ariaLabel,
}: SelectProps) {
  const field = useFieldContext();
  const listId = `ui-select-${useId().replace(/:/g, "")}`;

  const isControlled = value !== undefined;
  const [inner, setInner] = useState<SelectValue | null>(defaultValue);
  const current: SelectValue | null = isControlled ? value ?? null : inner;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  const [dropUp, setDropUp] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const isInvalid = invalid ?? field?.invalid ?? false;
  const isRequired = required ?? field?.required ?? false;

  const selected = options.find((o) => o.value === current) ?? null;
  const filtered = useMemo(
    () => (searchable ? filterOptions(options, query) : options),
    [options, query, searchable]
  );

  const activeId =
    open && active >= 0 && filtered[active] ? `${listId}-${active}` : undefined;

  const openList = () => {
    if (disabled) return;

    // buka ke atas kalau ruang di bawah sempit dan di atas lebih lega
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const below = window.innerHeight - rect.bottom;
      setDropUp(below < 250 && rect.top > below);
    }

    setQuery("");

    const idx = options.findIndex((o) => o.value === current && !o.disabled);
    setActive(idx >= 0 ? idx : nextEnabled(options, -1, 1));
    setOpen(true);
  };

  const close = (refocus: boolean) => {
    setOpen(false);
    setQuery("");
    if (refocus) triggerRef.current?.focus();
  };

  const choose = (opt: SelectOption) => {
    if (opt.disabled) return;

    if (!isControlled) setInner(opt.value);
    onChange?.(opt.value, opt);
    close(true);
  };

  const clear = () => {
    if (!isControlled) setInner(null);
    onChange?.(null, null);
    triggerRef.current?.focus();
  };

  const onQueryChange = (v: string) => {
    setQuery(v);
    setActive(nextEnabled(filterOptions(options, v), -1, 1));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;

    // tombol hapus punya perilaku sendiri
    if ((e.target as HTMLElement).closest(".ui-select__clear")) return;

    if (!open) {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "Enter" ||
        e.key === " "
      ) {
        e.preventDefault();
        openList();
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((a) => nextEnabled(filtered, a, 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((a) => nextEnabled(filtered, a, -1));
        break;
      case "Home":
        e.preventDefault();
        setActive(nextEnabled(filtered, -1, 1));
        break;
      case "End":
        e.preventDefault();
        setActive(nextEnabled(filtered, 0, -1));
        break;
      case "Enter":
        e.preventDefault();
        if (filtered[active]) choose(filtered[active]);
        break;
      case " ":
        // di kotak cari, spasi harus tetap bisa diketik
        if (!searchable) {
          e.preventDefault();
          if (filtered[active]) choose(filtered[active]);
        }
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        close(true);
        break;
      case "Tab":
        close(false);
        break;
    }
  };

  // klik di luar menutup daftar
  useEffect(() => {
    if (!open) return;

    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };

    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // fokus ke kotak cari saat dibuka
  useEffect(() => {
    if (open && searchable) searchRef.current?.focus();
  }, [open, searchable]);

  // opsi aktif selalu terlihat
  useEffect(() => {
    if (!open) return;
    listRef.current
      ?.querySelector<HTMLElement>('[data-active="true"]')
      ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const showClear = clearable && !!selected && !disabled;

  return (
    <div
      ref={rootRef}
      className={cx(
        "ui-select",
        `ui-select--${size}`,
        open && "is-open",
        isInvalid && "is-invalid",
        disabled && "is-disabled",
        showClear && "has-clear",
        className
      )}
      onKeyDown={onKeyDown}
    >
      <div className="ui-select__control">
        <button
          ref={triggerRef}
          type="button"
          id={id ?? field?.id}
          className="ui-select__trigger"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={!searchable ? activeId : undefined}
          aria-invalid={isInvalid || undefined}
          aria-describedby={field?.describedBy}
          aria-label={ariaLabel}
          disabled={disabled}
          onClick={() => (open ? close(false) : openList())}
        >
          <span className={cx("ui-select__value", !selected && "is-placeholder")}>
            {selected ? selected.label : placeholder}
          </span>

          <svg
            className="ui-select__chevron"
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>

        {showClear && (
          <button
            type="button"
            className="ui-select__clear"
            aria-label="Hapus pilihan"
            onClick={clear}
          >
            <svg
              width="10"
              height="10"
              viewBox="0 0 10 10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M2 2l6 6M8 2 2 8" />
            </svg>
          </button>
        )}
      </div>

      {/* supaya nilai ikut terkirim di form dan validasi `required` jalan */}
      {(name || isRequired) && (
        <input
          className="ui-select__native"
          tabIndex={-1}
          aria-hidden="true"
          name={name}
          required={isRequired}
          disabled={disabled}
          value={current === null ? "" : String(current)}
          onChange={() => {}}
        />
      )}

      {open && (
        <div className={cx("ui-select__popover", dropUp && "is-up")}>
          {searchable && (
            <div className="ui-select__search">
              <input
                ref={searchRef}
                type="text"
                className="ui-select__search-input"
                value={query}
                placeholder={searchPlaceholder}
                aria-label="Cari pilihan"
                aria-controls={listId}
                aria-activedescendant={activeId}
                onChange={(e) => onQueryChange(e.target.value)}
              />
            </div>
          )}

          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            className="ui-select__list"
          >
            {filtered.length === 0 && (
              <li className="ui-select__empty" role="presentation">
                {emptyText}
              </li>
            )}

            {filtered.map((opt, i) => {
              const isSelected = opt.value === current;

              return (
                <li
                  key={String(opt.value)}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled || undefined}
                  data-active={i === active}
                  className={cx(
                    "ui-select__option",
                    isSelected && "is-selected",
                    opt.disabled && "is-disabled"
                  )}
                  onMouseEnter={() => !opt.disabled && setActive(i)}
                  // jaga fokus tetap di trigger/kotak cari saat diklik
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(opt)}
                >
                  <span>{opt.label}</span>
                  {isSelected && (
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M2.5 6.5 5 9l4.5-5.5" />
                    </svg>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
