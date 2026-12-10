"use client";

import { FileX2, SearchIcon } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react"

export type HeaderButton = {
  text: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
};

export type DataTableColumn<T> = {
  key: string;
  header: ReactNode;
  cell?: (row: T, index: number) => ReactNode; // default: row[key]

  /**
   * Default: true
   * false = kolom tidak bisa di-sort
   */
  sortable?: boolean;

  sortValue?: (
    row: T
  ) => string | number | null | undefined; // default: row[key]

  filterable?: boolean; // default true
  filterValue?: (
    row: T
  ) => string | number | null | undefined; // default: sortValue, lalu row[key]

  align?: "left" | "center" | "right";
  width?: string;
  className?: string;
};

export type DataTableProps<T> = {
  columns: DataTableColumn<T>[];
  data: T[] | null | undefined;
  rowKey: keyof T | ((row: T, index: number) => string | number);

  loading?: boolean;
  skeletonRows?: number;
  emptyText?: string;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  maxHeight?: number | string;
  className?: string;

  searchable?: boolean;
  searchPlaceholder?: string;

  columnFilters?: boolean;

  toolbarItems?: HeaderButton[]; 

  /**
   * Master switch sorting.
   * Default: true
   *
   * allowSorting={false}
   * => semua kolom tidak bisa sorting
   *
   * allowSorting={true}
   * => semua kolom sortable kecuali sortable: false
   */
  allowSorting?: boolean;

  selection?: "multiple" | "single" | "none";
  onSelectionChange?: (
    rows: T[],
    keys: (string | number)[]
  ) => void;
};

type Sort = {
  key: string;
  dir: "asc" | "desc";
} | null;

const alignCls = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

function compare(a: unknown, b: unknown) {
  const aNil = a === null || a === undefined || a === "";
  const bNil = b === null || b === undefined || b === "";

  if (aNil && bNil) return 0;
  if (aNil) return 1;
  if (bNil) return -1;

  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }

  return String(a).localeCompare(String(b), "id", {
    numeric: true,
  });
}

/* Ubah nilai apa pun (termasuk objek bersarang) jadi teks untuk dicari */
function toSearchText(value: unknown, depth = 0): string {
  if (value === null || value === undefined) return "";

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (typeof value === "object") {
    if (depth > 3) return "";

    return Object.values(value as object)
      .map((v) => toSearchText(v, depth + 1))
      .join(" ");
  }

  return String(value);
}

/* ---------- Skeleton ---------- */

export function TableSkeleton({
  columns,
  rows = 6,
}: {
  columns: number;
  rows?: number;
}) {
  const widths = [
    "w-3/4",
    "w-1/2",
    "w-2/3",
    "w-5/6",
  ];

  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r}>
          {Array.from({ length: columns }).map((_, c) => (
            <td key={c}>
              <div
                className={`h-2.5 rounded bg-slate-200 animate-pulse ${
                  widths[(r + c) % widths.length]
                }`}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

/* ---------- DataTable ---------- */

export function DataTable<T>({
  columns,
  data,
  rowKey,

  loading = false,
  skeletonRows = 6,
  emptyText = "Tidak ada data.",
  onRowClick,
  pageSize,
  maxHeight,
  className = "",

  searchable = false,
  searchPlaceholder = "Cari di semua kolom...",
  columnFilters = true,

  toolbarItems,

  // Default sorting ON
  allowSorting = true,

  selection = "none",
  onSelectionChange,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [colQuery, setColQuery] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string | number>>(
    new Set()
  );

  const rows = data ?? [];

  const hasData = rows.length > 0;
  const showSkeleton = loading && !hasData;
  const refreshing = loading && hasData;

  const q = query.trim().toLowerCase();

  const activeColFilters = Object.entries(colQuery)
    .map(([key, v]) => [key, v.trim().toLowerCase()] as const)
    .filter(([, v]) => v);

  const filtering =
    q.length > 0 || activeColFilters.length > 0;

  const getKey = (row: T, i: number) =>
    typeof rowKey === "function"
      ? rowKey(row, i)
      : String((row as any)[rowKey]);

  /*
   * ---------------------------------------------------------
   * Search index
   * ---------------------------------------------------------
   */

  const index = useMemo(
    () =>
      rows.map((row) => {
        const cols: Record<string, string> = {};

        for (const c of columns) {
          const v = c.filterValue
            ? c.filterValue(row)
            : c.sortValue
            ? c.sortValue(row)
            : (row as any)[c.key];

          cols[c.key] = toSearchText(v).toLowerCase();
        }

        const text =
          `${toSearchText(row)} ${Object.values(cols).join(" ")}`
            .toLowerCase();

        return {
          row,
          text,
          cols,
        };
      }),
    [rows, columns]
  );

  /*
   * ---------------------------------------------------------
   * Filter
   * ---------------------------------------------------------
   */

  const filtered = useMemo(() => {
    if (!filtering) return rows;

    return index
      .filter(
        (i) =>
          (!q || i.text.includes(q)) &&
          activeColFilters.every(([key, v]) =>
            (i.cols[key] ?? "").includes(v)
          )
      )
      .map((i) => i.row);

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, rows, q, colQuery]);

  /*
   * ---------------------------------------------------------
   * Sort
   *
   * allowSorting = false
   * => tidak melakukan sorting
   *
   * sortable = false
   * => kolom tersebut tidak boleh sorting
   * ---------------------------------------------------------
   */

  const sorted = useMemo(() => {
    if (!sort || !allowSorting) {
      return filtered;
    }

    const col = columns.find(
      (c) => c.key === sort.key
    );

    // Column tidak ditemukan
    if (!col) {
      return filtered;
    }

    // Column secara eksplisit tidak sortable
    if (col.sortable === false) {
      return filtered;
    }

    const val = (r: T) =>
      col.sortValue
        ? col.sortValue(r)
        : (r as any)[col.key];

    const out = [...filtered].sort((a, b) =>
      compare(val(a), val(b))
    );

    return sort.dir === "desc"
      ? out.reverse()
      : out;
  }, [
    filtered,
    sort,
    columns,
    allowSorting,
  ]);

  /*
   * ---------------------------------------------------------
   * Pagination
   * ---------------------------------------------------------
   */

  const totalPages = pageSize
    ? Math.max(
        1,
        Math.ceil(sorted.length / pageSize)
      )
    : 1;

  const safePage = Math.min(page, totalPages);

  const visible = pageSize
    ? sorted.slice(
        (safePage - 1) * pageSize,
        safePage * pageSize
      )
    : sorted;

  /*
   * ---------------------------------------------------------
   * Sorting
   * ---------------------------------------------------------
   */

  const toggleSort = (key: string) => {
    // Master switch
    if (!allowSorting) return;

    const col = columns.find(
      (c) => c.key === key
    );

    // Explicitly disabled
    if (!col || col.sortable === false) {
      return;
    }

    setPage(1);

    setSort((current) => {
      // Column berbeda
      if (!current || current.key !== key) {
        return {
          key,
          dir: "asc",
        };
      }

      // ASC -> DESC
      if (current.dir === "asc") {
        return {
          key,
          dir: "desc",
        };
      }

      // DESC -> reset
      return null;
    });
  };

  /*
   * ---------------------------------------------------------
   * Search
   * ---------------------------------------------------------
   */

  const onSearch = (v: string) => {
    setQuery(v);
    setPage(1);
  };

  const onColSearch = (
    key: string,
    v: string
  ) => {
    setColQuery((s) => ({
      ...s,
      [key]: v,
    }));

    setPage(1);
  };

  const resetFilters = () => {
    setQuery("");
    setColQuery({});
    setPage(1);
  };

  /*
   * ---------------------------------------------------------
   * Column filter
   * ---------------------------------------------------------
   */

  const showFilterRow =
    columnFilters &&
    columns.some(
      (c) => c.filterable !== false
    );

  /*
   * ---------------------------------------------------------
   * Selection
   * ---------------------------------------------------------
   */

  const keyOf = (
    row: T
  ): string | number =>
    typeof rowKey === "function"
      ? rowKey(row, 0)
      : String((row as any)[rowKey]);

  const emitSelection = (
    next: Set<string | number>
  ) => {
    setSelected(next);

    onSelectionChange?.(
      rows.filter((r) =>
        next.has(keyOf(r))
      ),
      [...next]
    );
  };

  const toggleRow = (row: T) => {
    const k = keyOf(row);

    if (selection === "single") {
      emitSelection(
        selected.has(k)
          ? new Set()
          : new Set([k])
      );

      return;
    }

    const next = new Set(selected);

    next.has(k)
      ? next.delete(k)
      : next.add(k);

    emitSelection(next);
  };

  /*
   * "Pilih semua" berlaku untuk semua
   * baris hasil filter (lintas halaman)
   */

  const allSelected =
    sorted.length > 0 &&
    sorted.every((r) =>
      selected.has(keyOf(r))
    );

  const someSelected =
    !allSelected &&
    sorted.some((r) =>
      selected.has(keyOf(r))
    );

  const toggleAll = () => {
    const next = new Set(selected);

    if (allSelected) {
      sorted.forEach((r) =>
        next.delete(keyOf(r))
      );
    } else {
      sorted.forEach((r) =>
        next.add(keyOf(r))
      );
    }

    emitSelection(next);
  };

  const hasSelection = selection !== "none";

  const colCount = columns.length + (hasSelection ? 1 : 0);

  /*
   * ---------------------------------------------------------
   * Render
   * ---------------------------------------------------------
   */

  const hasToolbar = !!toolbarItems?.length;

  const isLeft = searchable && !hasToolbar;
  const isRight = !searchable && hasToolbar;
  const isBetween = searchable && hasToolbar;

  const headerClass = [
    "flex items-center gap-2",
    isLeft && "justify-start",
    isRight && "justify-end",
    isBetween && "justify-between",
  ].filter(Boolean).join(" ");

  return (
    <>
      {/* HEADER TABLE - SEARCH AND BUTTON */}
      <div className={headerClass}>
        {searchable && (
          <div className="flex items-center gap-2 shrink-0">
            <div className="relative w-full max-w-64">
              <input
                type="search"
                value={query}
                onChange={(e) =>
                  onSearch(e.target.value)
                }
                placeholder={searchPlaceholder}
                aria-label="Cari di semua kolom"
                className="nayaga-input-sm pr-6"
              />

              {query && (
                <button
                  type="button"
                  onClick={() => onSearch("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-[11px] leading-none"
                >
                  ✕
                </button>
              )}
            </div>

            {filtering && hasData && (
              <>
                <span className="text-[10.5px] text-slate-500 whitespace-nowrap">
                  {filtered.length} dari{" "}
                  {rows.length} data
                </span>

                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn-reset ml-2"
                >
                  Reset filter
                </button>
              </>
            )}
          </div>
        )}

        {toolbarItems && toolbarItems.length > 0 && (
          <div className="flex items-center justify-end gap-2 ">
            {toolbarItems?.map((btn, i) => (
              <button
                key={`${btn.text}-${i}`}
                type="button"
                className={btn.className}
                onClick={btn.onClick}
                disabled={btn.disabled}
              >
                {btn.text}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className={`table-card relative ${className}`}
        style={{ maxHeight }}
      >
        {refreshing && (
          <div className="absolute inset-x-0 top-0 z-20 h-0.5 bg-nayaga-500 animate-pulse" />
        )}

        <div className="table-scroll scrollbar-thin">
          <table
            className="nayaga-table"
            aria-busy={loading}
          >
            <thead className="sticky-thead">
              <tr>
                {hasSelection && (
                  <th
                    style={{ width: 36 }}
                    className="text-center border-r border-gray-300"
                  >
                    <div className="flex items-center justify-center">
                      {selection === "multiple" && (
                        <input
                          type="checkbox"
                          className="size-3.5 accent-nayaga-500"
                          checked={allSelected}
                          ref={(el) => {
                            if (el) {
                              el.indeterminate =
                                someSelected;
                            }
                          }}
                          onChange={toggleAll}
                          disabled={
                            sorted.length === 0
                          }
                          aria-label="Pilih semua"
                        />
                      )}
                    </div>
                  </th>
                )}

                {/*
                * ------------------------------------------------
                * HEADER COLUMNS
                *
                * sortable default = true
                * sortable: false = disabled
                * allowSorting false = semua disabled
                * ------------------------------------------------
                */}

                {columns.map((col) => {
                  const active =
                    sort?.key === col.key;

                  const sortable =
                    allowSorting &&
                    col.sortable !== false;

                  return (
                    <th
                      key={col.key}
                      style={{
                        width: col.width,
                      }}
                      className={`
                        ${alignCls[
                          col.align ?? "left"
                        ]}
                        ${
                          sortable
                            ? "cursor-pointer select-none hover:bg-nayaga-300"
                            : ""
                        }
                      `}
                      onClick={
                        sortable
                          ? () =>
                              toggleSort(
                                col.key
                              )
                          : undefined
                      }
                      aria-sort={
                        active
                          ? sort!.dir === "asc"
                            ? "ascending"
                            : "descending"
                          : undefined
                      }
                    >
                      {col.header}

                      {sortable && (
                        <span
                          className={`ml-1 text-[10px] ${
                            active
                              ? "text-black"
                              : "text-gray-700"
                          }`}
                        >
                          {active
                            ? sort!.dir === "asc"
                              ? "▲"
                              : "▼"
                            : "↕"}
                        </span>
                      )}
                    </th>
                  );
                })}
              </tr>

              {/* Baris filter per kolom */}

              {showFilterRow && (
                <tr className="bg-slate-50">
                  {hasSelection && (
                    <th className="border-r border-gray-300" />
                  )}

                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className="
                        px-1.5! py-1!
                        font-normal
                        normal-case
                        tracking-normal
                        focus-within:shadow-[inset_0_-2px_0_#1650b0]
                        [&_input]:w-full
                        [&_input]:bg-transparent
                        [&_input]:p-0
                        [&_input]:text-[11px]
                        [&_input]:font-normal
                        [&_input]:text-slate-900
                        [&_input]:rounded-none
                        [&_input]:border-0
                        [&_input]:shadow-none
                        [&_input]:outline-none
                        [&_input]:ring-0
                      "
                    >
                      {col.filterable !== false && (
                        <div className="flex gap-1 items-center">
                          <SearchIcon
                            className="text-slate-600"
                            size={13}
                          />

                          <input
                            type="text"
                            value={
                              colQuery[
                                col.key
                              ] ?? ""
                            }
                            onChange={(e) =>
                              onColSearch(
                                col.key,
                                e.target.value
                              )
                            }
                            aria-label={`Filter kolom ${col.key}`}
                          />
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              )}
            </thead>

            <tbody>
              {showSkeleton && (
                <TableSkeleton
                  columns={colCount}
                  rows={skeletonRows}
                />
              )}

              {!showSkeleton &&
                sorted.length === 0 && (
                  <tr>
                    <td
                      colSpan={colCount}
                      className="py-6 text-center text-slate-400"
                    >
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400 p-6">
                        <FileX2
                          size={42}
                          className="text-slate-400"
                        />

                        <span className="text-[12px] font-medium text-slate-500">
                          {filtering &&
                          hasData
                            ? "Tidak ada data yang cocok dengan filter."
                            : emptyText}
                        </span>
                      </div>
                    </td>
                  </tr>
                )
              }

              {!showSkeleton &&
                visible.map((row, i) => (
                  <tr
                    key={getKey(row, i)}
                    onClick={
                      onRowClick
                        ? () =>
                            onRowClick(row)
                        : undefined
                    }
                    className={`
                      hover:bg-nayaga-100
                      ${
                        onRowClick
                          ? "cursor-pointer"
                          : ""
                      }
                      ${
                        refreshing
                          ? "opacity-60"
                          : ""
                      }
                    `}
                  >
                    {hasSelection && (
                      <td
                        className="text-center border-r border-gray-300"
                        onClick={(e) =>
                          e.stopPropagation()
                        }
                      >
                        <input
                          type={
                            selection ===
                            "single"
                              ? "radio"
                              : "checkbox"
                          }
                          checked={selected.has(
                            keyOf(row)
                          )}
                          onChange={() =>
                            toggleRow(row)
                          }
                          aria-label="Pilih baris"
                        />
                      </td>
                    )}

                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={`
                          ${
                            alignCls[
                              col.align ??
                                "left"
                            ]
                          }
                          ${col.className ?? ""}
                        `}
                      >
                        {col.cell
                          ? col.cell(row, i)
                          : ((row as any)[
                              col.key
                            ] ?? "—")}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}

        {pageSize &&
          sorted.length > 0 &&
          !showSkeleton && (
            <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-t border-slate-200 text-[10.5px] text-slate-500 shrink-0">
              <span>
                {
                  (safePage - 1) *
                  pageSize +
                  1
                }
                {" - "}
                {Math.min(
                  safePage * pageSize,
                  sorted.length
                )}{" "}
                dari {sorted.length}
              </span>

              <div className="flex items-center gap-1">
                <button
                  className="nayaga-btn-ghost"
                  disabled={safePage <= 1}
                  onClick={() =>
                    setPage(safePage - 1)
                  }
                >
                  ‹ Prev
                </button>

                <span className="px-1 font-mono">
                  {safePage}/{totalPages}
                </span>

                <button
                  className="nayaga-btn-ghost"
                  disabled={
                    safePage >= totalPages
                  }
                  onClick={() =>
                    setPage(safePage + 1)
                  }
                >
                  Next ›
                </button>
              </div>
            </div>
          )}
      </div>
    </>
  );
}