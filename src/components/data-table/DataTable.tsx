"use client";

import {
  Columns3,
  FileSpreadsheet,
  FileX2,
  GripVertical,
  SearchIcon,
} from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type HeaderButton = {
  text: string;
  className?: string;
  disabled?: boolean;
  onClick: () => void;
};

export type DataTableColumn<T> = {
  key: string;
  header: ReactNode;

  /**
   * Teks polos untuk nama kolom di daftar "Atur kolom" dan header Excel.
   * Default: header (kalau string), kalau tidak key.
   */
  title?: string;

  cell?: (row: T, index: number) => ReactNode; // default: row[key]

  /** Default: true. false = kolom tidak bisa di-sort */
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined; // default: row[key]

  filterable?: boolean; // default true
  filterValue?: (row: T) => string | number | null | undefined; // default: sortValue, lalu row[key]

  /**
   * Nilai yang ditulis ke Excel.
   * Default: sortValue, lalu row[key]
   */
  exportValue?: (row: T) => string | number | boolean | Date | null | undefined;

  /** Default: true. false = kolom tidak bisa disembunyikan */
  hideable?: boolean;

  align?: "left" | "center" | "right";
  width?: string;
  className?: string;
};

export type SummaryType = "sum" | "avg" | "min" | "max" | "count";

export type SummaryItem<T> = {
  /** key kolom tempat ringkasan ditampilkan */
  column: string;

  /** Default: "sum". Diabaikan kalau `custom` diisi */
  type?: SummaryType;

  /** Default: Total / Rata-rata / Min / Maks / Jumlah */
  label?: string;

  /** Ambil angka dari baris. Default: sortValue kolom, lalu row[column] */
  value?: (row: T) => number | null | undefined;

  /** Format angka hasil hitung. Default: toLocaleString("id-ID") */
  format?: (value: number) => ReactNode;

  /**
   * Ringkasan bebas. Menerima semua baris hasil filter (lintas halaman).
   * Kalau diisi, `type` dan `format` tidak dipakai.
   */
  custom?: (rows: T[]) => ReactNode;

  /** Nilai `custom` untuk Excel (ReactNode tidak bisa ditulis ke Excel) */
  exportValue?: (rows: T[]) => string | number | null;
};

export type HeaderButtonProps = HeaderButton;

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
   * Master switch sorting. Default: true
   */
  allowSorting?: boolean;

  selection?: "multiple" | "single" | "none";
  onSelectionChange?: (rows: T[], keys: (string | number)[]) => void;

  /**
   * Tombol "Export Excel" di toolbar. Default: false
   * Isi file: baris hasil filter + sort (semua halaman),
   * kolom yang tampil, sesuai urutan kolom saat ini.
   * Butuh: npm install exceljs
   */
  exportExcel?: boolean;
  exportFileName?: string; // default: "data" (tanpa .xlsx)

  /** Baris ringkasan di bawah tabel (sum, avg, min, max, count, atau custom) */
  summaryItems?: SummaryItem<T>[];

  /** Kolom bisa digeser dengan drag di header. Default: false */
  draggableColumns?: boolean;
  onColumnOrderChange?: (keys: string[]) => void;

  /** Tombol ikon untuk sembunyi/tampil kolom. Default: true */
  columnChooser?: boolean;
  /** key kolom yang disembunyikan di awal */
  defaultHiddenColumns?: string[];
  /** Dipanggil dengan daftar key kolom yang sedang disembunyikan */
  onColumnVisibilityChange?: (hiddenKeys: string[]) => void;
};

type Sort = {
  key: string;
  dir: "asc" | "desc";
} | null;

type DropSide = "before" | "after";

type ColumnDrag = {
  key: string; // kolom yang sedang di-drag
  x: number; // posisi kursor (untuk ghost)
  y: number;
  over: { key: string; side: DropSide } | null; // target drop
  line: { x: number; top: number; height: number } | null; // garis penanda
};

const alignCls = {
  left: "text-left",
  center: "text-center",
  right: "text-right",
} as const;

const toolBtnCls =
  "inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50";

const DEFAULT_SUMMARY_LABEL: Record<SummaryType, string> = {
  sum: "Total",
  avg: "Rata-rata",
  min: "Min",
  max: "Maks",
  count: "Jumlah",
};

/* ---------- Helpers ---------- */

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

function colTitle<T>(col: DataTableColumn<T>): string {
  return col.title ?? (typeof col.header === "string" ? col.header : col.key);
}

/* Nilai sel Excel: angka/tanggal/boolean dibiarkan, sisanya jadi teks */
function toExcelValue(value: unknown): string | number | boolean | Date {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value;
  if (
    typeof value === "number" ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  return toSearchText(value);
}

type SummaryResult = {
  label: string;
  node: ReactNode;
  raw: number | null; // angka mentah (untuk Excel)
  exportValue: string | number | null; // untuk summary custom
};

function buildSummary<T>(
  item: SummaryItem<T>,
  col: DataTableColumn<T>,
  rows: T[]
): SummaryResult {
  if (item.custom) {
    return {
      label: item.label ?? "",
      node: (
        <>
          {item.label && (
            <span className="mr-1 font-normal text-slate-500">
              {item.label}
            </span>
          )}
          {item.custom(rows)}
        </>
      ),
      raw: null,
      exportValue: item.exportValue ? item.exportValue(rows) : null,
    };
  }

  const type = item.type ?? "sum";
  const label = item.label ?? DEFAULT_SUMMARY_LABEL[type];

  const read =
    item.value ??
    ((r: T): number | null => {
      const v = col.sortValue
        ? col.sortValue(r)
        : (r as any)[col.key];

      if (v === null || v === undefined || v === "") return null;

      const n = Number(v);
      return Number.isNaN(n) ? null : n;
    });

  let raw: number | null = null;

  if (type === "count") {
    raw = rows.length;
  } else {
    const nums: number[] = [];

    for (const r of rows) {
      const n = read(r);
      if (typeof n === "number" && !Number.isNaN(n)) nums.push(n);
    }

    if (nums.length > 0) {
      const sum = nums.reduce((a, b) => a + b, 0);

      if (type === "sum") raw = sum;
      else if (type === "avg") raw = sum / nums.length;
      else if (type === "min") raw = nums.reduce((a, b) => (b < a ? b : a));
      else if (type === "max") raw = nums.reduce((a, b) => (b > a ? b : a));
    }
  }

  const shown =
    raw === null
      ? "—"
      : item.format
      ? item.format(raw)
      : raw.toLocaleString("id-ID", { maximumFractionDigits: 2 });

  return {
    label,
    node: (
      <>
        <span className="mr-1 font-normal text-slate-500">{label}</span>
        <span>{shown}</span>
      </>
    ),
    raw,
    exportValue: null,
  };
}

/* ---------- Skeleton ---------- */

export function TableSkeleton({
  columns,
  rows = 6,
}: {
  columns: number;
  rows?: number;
}) {
  const widths = ["w-3/4", "w-1/2", "w-2/3", "w-5/6"];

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

  allowSorting = true,

  selection = "none",
  onSelectionChange,

  exportExcel = false,
  exportFileName = "data",

  summaryItems,

  draggableColumns = false,
  onColumnOrderChange,

  columnChooser = true,
  defaultHiddenColumns,
  onColumnVisibilityChange,
}: DataTableProps<T>) {
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [colQuery, setColQuery] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<Set<string | number>>(new Set());

  // urutan & visibilitas kolom
  const [colOrder, setColOrder] = useState<string[]>(() =>
    columns.map((c) => c.key)
  );
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(
    () => new Set(defaultHiddenColumns ?? [])
  );
  const [drag, setDrag] = useState<ColumnDrag | null>(null);
  const thRefs = useRef(new Map<string, HTMLTableCellElement>());
  const suppressClickRef = useRef(false);
  const [chooserOpen, setChooserOpen] = useState(false);
  const chooserRef = useRef<HTMLDivElement>(null);

  const [exporting, setExporting] = useState(false);

  const rows = useMemo(() => data ?? [], [data]);

  const hasData = rows.length > 0;
  const showSkeleton = loading && !hasData;
  const refreshing = loading && hasData;

  /*
   * ---------------------------------------------------------
   * Kolom: urutan + yang tampil
   * ---------------------------------------------------------
   */

  // Urutan mengikuti colOrder; kolom baru dari props ditaruh di akhir
  const orderedColumns = useMemo(() => {
    const map = new Map(columns.map((c) => [c.key, c]));
    const known = colOrder.filter((k) => map.has(k));
    const missing = columns
      .map((c) => c.key)
      .filter((k) => !known.includes(k));

    return [...known, ...missing].map((k) => map.get(k)!);
  }, [columns, colOrder]);

  const visibleColumns = useMemo(
    () => orderedColumns.filter((c) => !hiddenCols.has(c.key)),
    [orderedColumns, hiddenCols]
  );

  // Pindahkan kolom `from` ke sebelum/sesudah kolom `target`
  const moveColumnTo = (from: string, target: string, side: DropSide) => {
    if (from === target) return;

    const keys = orderedColumns.map((c) => c.key).filter((k) => k !== from);
    const ti = keys.indexOf(target);
    if (ti < 0) return;

    keys.splice(side === "before" ? ti : ti + 1, 0, from);

    setColOrder(keys);
    onColumnOrderChange?.(keys);
  };

  // Drag kolom ala DevExtreme: ghost header ikut kursor + garis penanda drop
  const startColumnDrag = (e: React.PointerEvent, key: string) => {
    if (!draggableColumns || e.button !== 0) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const keys = visibleColumns.map((c) => c.key);

    let active = false;
    let over: { key: string; side: DropSide } | null = null;

    // Cari kolom di bawah kursor + sisi (kiri/kanan) + posisi garis
    const locate = (x: number) => {
      const cells = keys
        .map((k) => ({ k, el: thRefs.current.get(k) }))
        .filter((c): c is { k: string; el: HTMLTableCellElement } => !!c.el);

      if (cells.length === 0) return { target: null, line: null };

      const rects = cells.map((c) => ({
        k: c.k,
        r: c.el.getBoundingClientRect(),
      }));

      let hit = rects.find(({ r }) => x >= r.left && x <= r.right);

      // kursor di luar tabel: tempel ke ujung kiri / kanan
      if (!hit) hit = x < rects[0].r.left ? rects[0] : rects[rects.length - 1];

      const side: DropSide =
        x < hit.r.left + hit.r.width / 2 ? "before" : "after";

      return {
        target: { key: hit.k, side },
        line: {
          x: side === "before" ? hit.r.left : hit.r.right,
          top: hit.r.top,
          height: hit.r.height,
        },
      };
    };

    const onMove = (ev: PointerEvent) => {
      if (!active) {
        // ambang 5px supaya klik biasa (sort) tidak dianggap drag
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 5) return;

        active = true;
        document.body.style.userSelect = "none";
        document.body.style.cursor = "grabbing";
      }

      const { target, line } = locate(ev.clientX);
      over = target;

      setDrag({ key, x: ev.clientX, y: ev.clientY, over: target, line });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);

      if (!active) return;

      document.body.style.userSelect = "";
      document.body.style.cursor = "";

      // klik yang menyusul setelah drag jangan memicu sort
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      if (over && over.key !== key) moveColumnTo(key, over.key, over.side);

      setDrag(null);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const toggleColumn = (key: string) => {
    const next = new Set(hiddenCols);

    if (next.has(key)) next.delete(key);
    else next.add(key);

    setHiddenCols(next);
    onColumnVisibilityChange?.([...next]);
  };

  const showAllColumns = () => {
    setHiddenCols(new Set());
    onColumnVisibilityChange?.([]);
  };

  // Tutup popover kalau klik di luar / tekan Escape
  useEffect(() => {
    if (!chooserOpen) return;

    const onDown = (e: MouseEvent) => {
      if (!chooserRef.current?.contains(e.target as Node)) {
        setChooserOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setChooserOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [chooserOpen]);

  /*
   * ---------------------------------------------------------
   * Key baris (dipakai untuk React key & selection)
   * ---------------------------------------------------------
   */

  const getKey = (row: T, i: number): string | number =>
    typeof rowKey === "function"
      ? rowKey(row, i)
      : String((row as any)[rowKey]);

  const keyMap = useMemo(() => {
    const m = new Map<T, string | number>();
    rows.forEach((r, i) => m.set(r, getKey(r, i)));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, rowKey]);

  const keyOf = (row: T): string | number =>
    keyMap.get(row) ?? getKey(row, 0);

  /*
   * ---------------------------------------------------------
   * Search & filter
   * ---------------------------------------------------------
   */

  const q = query.trim().toLowerCase();

  // Filter kolom yang disembunyikan tidak ikut berlaku
  const activeColFilters = Object.entries(colQuery)
    .map(([key, v]) => [key, v.trim().toLowerCase()] as const)
    .filter(([key, v]) => v && !hiddenCols.has(key));

  const filtering = q.length > 0 || activeColFilters.length > 0;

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

        const text = `${toSearchText(row)} ${Object.values(cols).join(" ")}`.toLowerCase();

        return { row, text, cols };
      }),
    [rows, columns]
  );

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
  }, [index, rows, q, colQuery, hiddenCols]);

  /*
   * ---------------------------------------------------------
   * Sort
   * ---------------------------------------------------------
   */

  const sorted = useMemo(() => {
    if (!sort || !allowSorting) return filtered;

    const col = columns.find((c) => c.key === sort.key);

    if (!col || col.sortable === false) return filtered;

    const val = (r: T) =>
      col.sortValue ? col.sortValue(r) : (r as any)[col.key];

    const out = [...filtered].sort((a, b) => compare(val(a), val(b)));

    return sort.dir === "desc" ? out.reverse() : out;
  }, [filtered, sort, columns, allowSorting]);

  /*
   * ---------------------------------------------------------
   * Pagination
   * ---------------------------------------------------------
   */

  const totalPages = pageSize
    ? Math.max(1, Math.ceil(sorted.length / pageSize))
    : 1;

  const safePage = Math.min(page, totalPages);

  const visible = pageSize
    ? sorted.slice((safePage - 1) * pageSize, safePage * pageSize)
    : sorted;

  const toggleSort = (key: string) => {
    if (!allowSorting) return;

    const col = columns.find((c) => c.key === key);
    if (!col || col.sortable === false) return;

    setPage(1);

    setSort((current) => {
      if (!current || current.key !== key) return { key, dir: "asc" };
      if (current.dir === "asc") return { key, dir: "desc" };
      return null;
    });
  };

  const onSearch = (v: string) => {
    setQuery(v);
    setPage(1);
  };

  const onColSearch = (key: string, v: string) => {
    setColQuery((s) => ({ ...s, [key]: v }));
    setPage(1);
  };

  const resetFilters = () => {
    setQuery("");
    setColQuery({});
    setPage(1);
  };

  const showFilterRow =
    columnFilters && visibleColumns.some((c) => c.filterable !== false);

  /*
   * ---------------------------------------------------------
   * Selection
   * ---------------------------------------------------------
   */

  const emitSelection = (next: Set<string | number>) => {
    setSelected(next);

    onSelectionChange?.(
      rows.filter((r) => next.has(keyOf(r))),
      [...next]
    );
  };

  const toggleRow = (row: T) => {
    const k = keyOf(row);

    if (selection === "single") {
      emitSelection(selected.has(k) ? new Set() : new Set([k]));
      return;
    }

    const next = new Set(selected);

    if (next.has(k)) next.delete(k);
    else next.add(k);

    emitSelection(next);
  };

  // "Pilih semua" berlaku untuk semua baris hasil filter (lintas halaman)
  const allSelected =
    sorted.length > 0 && sorted.every((r) => selected.has(keyOf(r)));

  const someSelected =
    !allSelected && sorted.some((r) => selected.has(keyOf(r)));

  const toggleAll = () => {
    const next = new Set(selected);

    if (allSelected) sorted.forEach((r) => next.delete(keyOf(r)));
    else sorted.forEach((r) => next.add(keyOf(r)));

    emitSelection(next);
  };

  const hasSelection = selection !== "none";

  const colCount = visibleColumns.length + (hasSelection ? 1 : 0);

  /*
   * ---------------------------------------------------------
   * Summary (dihitung dari semua baris hasil filter)
   * ---------------------------------------------------------
   */

  const summaryByCol = useMemo(() => {
    const map = new Map<string, SummaryResult[]>();
    if (!summaryItems?.length) return map;

    for (const item of summaryItems) {
      const col = columns.find((c) => c.key === item.column);
      if (!col) continue;

      const list = map.get(col.key) ?? [];
      list.push(buildSummary(item, col, sorted));
      map.set(col.key, list);
    }

    return map;
  }, [summaryItems, columns, sorted]);

  const hasSummary = visibleColumns.some((c) => summaryByCol.has(c.key));

  /*
   * ---------------------------------------------------------
   * Export Excel
   * ---------------------------------------------------------
   */

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);

    try {
      const mod: any = await import("exceljs");
      const Workbook = mod.Workbook ?? mod.default?.Workbook;

      const wb = new Workbook();
      const ws = wb.addWorksheet("Data");
      const cols = visibleColumns;

      // header
      const headerRow = ws.addRow(cols.map((c) => colTitle(c)));
      headerRow.font = { bold: true };
      headerRow.eachCell((cell: any) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE5E7EB" },
        };
        cell.border = { bottom: { style: "thin" } };
      });

      // data: semua baris hasil filter + sort
      for (const row of sorted) {
        ws.addRow(
          cols.map((c) =>
            toExcelValue(
              c.exportValue
                ? c.exportValue(row)
                : c.sortValue
                ? c.sortValue(row)
                : (row as any)[c.key]
            )
          )
        );
      }

      // baris ringkasan
      if (hasSummary) {
        const sumRow = ws.addRow(
          cols.map((c) => {
            const items = summaryByCol.get(c.key);
            if (!items?.length) return "";

            if (items.length === 1) {
              return items[0].raw ?? items[0].exportValue ?? "";
            }

            return items
              .map(
                (s) =>
                  `${s.label ? `${s.label}: ` : ""}${
                    s.raw ?? s.exportValue ?? ""
                  }`
              )
              .join(" | ");
          })
        );

        sumRow.font = { bold: true };
        sumRow.eachCell((cell: any) => {
          cell.border = { top: { style: "thin" } };
        });
      }

      // alignment mengikuti kolom di tabel (default: left)
      ws.eachRow((row: any, rowNumber: number) => {
        row.eachCell({ includeEmpty: true }, (cell: any, colNumber: number) => {
          const align = cols[colNumber - 1]?.align ?? "left";

          cell.alignment = {
            horizontal: align,
            vertical: "middle",
            // jarak supaya header rata kanan tidak tertutup panah filter Excel
            ...(rowNumber === 1 && align === "right" ? { indent: 1 } : {}),
          };
        });
      });

      // lebar kolom mengikuti isi (maks 50 karakter)
      ws.columns.forEach((column: any) => {
        let max = 8;

        column.eachCell({ includeEmpty: false }, (cell: any) => {
          const len = String(cell.value ?? "").length;
          if (len > max) max = len;
        });

        column.width = Math.min(max + 2, 50);
      });

      ws.views = [{ state: "frozen", ySplit: 1 }];
      if (cols.length > 0) {
        ws.autoFilter = {
          from: { row: 1, column: 1 },
          to: { row: 1, column: cols.length },
        };
      }

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${exportFileName}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error("Export Excel gagal:", err);
    } finally {
      setExporting(false);
    }
  };

  /*
   * ---------------------------------------------------------
   * Render
   * ---------------------------------------------------------
   */

  const hasToolbar =
    !!toolbarItems?.length || exportExcel || columnChooser;

  const isLeft = searchable && !hasToolbar;
  const isRight = !searchable && hasToolbar;
  const isBetween = searchable && hasToolbar;

  const headerClass = [
    "flex items-center gap-2",
    isLeft && "justify-start",
    isRight && "justify-end",
    isBetween && "justify-between",
  ]
    .filter(Boolean)
    .join(" ");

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
                onChange={(e) => onSearch(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Cari di semua kolom"
                className="zars-input-sm pr-6"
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
                  {filtered.length} dari {rows.length} data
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

        {hasToolbar && (
          <div className="flex items-center justify-end gap-2">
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

            {exportExcel && (
              <button
                type="button"
                className={toolBtnCls}
                onClick={handleExport}
                disabled={exporting || sorted.length === 0}
              >
                <FileSpreadsheet size={14} />
                {exporting ? "Mengekspor..." : "Export Excel"}
              </button>
            )}

            {columnChooser && (
              <div ref={chooserRef} className="relative">
                <button
                  type="button"
                  className={`${toolBtnCls} relative px-1.5`}
                  onClick={() => setChooserOpen((o) => !o)}
                  aria-label="Atur kolom"
                  aria-expanded={chooserOpen}
                  title="Tampilkan atau sembunyikan kolom"
                >
                  <Columns3 size={14} />

                  {hiddenCols.size > 0 && (
                    <span className="absolute -right-1 -top-1 flex size-3.5 items-center justify-center rounded-full bg-zars-500 text-[9px] leading-none text-white">
                      {hiddenCols.size}
                    </span>
                  )}
                </button>

                {chooserOpen && (
                  <div className="absolute right-0 top-full z-30 mt-1 w-56 rounded border border-slate-200 bg-white p-1 shadow-lg">
                    <div className="flex items-center justify-between px-2 py-1 text-[10.5px] text-slate-500">
                      <span>Kolom</span>

                      {hiddenCols.size > 0 && (
                        <button
                          type="button"
                          onClick={showAllColumns}
                          className="text-zars-500 hover:underline"
                        >
                          Tampilkan semua
                        </button>
                      )}
                    </div>

                    <ul className="max-h-64 overflow-y-auto">
                      {orderedColumns.map((col) => {
                        const hidden = hiddenCols.has(col.key);
                        const isLastVisible =
                          !hidden && visibleColumns.length === 1;
                        const locked =
                          col.hideable === false || isLastVisible;

                        return (
                          <li key={col.key}>
                            <label
                              className={`flex items-center gap-2 rounded px-2 py-1 text-[11px] ${
                                locked
                                  ? "text-slate-400"
                                  : "cursor-pointer text-slate-700 hover:bg-slate-100"
                              }`}
                            >
                              <input
                                type="checkbox"
                                className="size-3.5 accent-zars-500"
                                checked={!hidden}
                                disabled={locked}
                                onChange={() => toggleColumn(col.key)}
                              />
                              <span className="truncate">
                                {colTitle(col)}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div
        className={`table-card relative ${className}`}
        style={{ maxHeight }}
      >
        {refreshing && (
          <div className="absolute inset-x-0 top-0 z-20 h-0.5 bg-zars-500 animate-pulse" />
        )}

        <div className="table-scroll scrollbar-thin">
          <table className="data-table" aria-busy={loading}>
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
                          className="size-3.5 accent-zars-500"
                          checked={allSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someSelected;
                          }}
                          onChange={toggleAll}
                          disabled={sorted.length === 0}
                          aria-label="Pilih semua"
                        />
                      )}
                    </div>
                  </th>
                )}

                {visibleColumns.map((col) => {
                  const active = sort?.key === col.key;

                  const sortable = allowSorting && col.sortable !== false;

                  const thCls = [
                    alignCls[col.align ?? "left"],
                    sortable && "hover:bg-zars-300",
                    sortable && !draggableColumns && "cursor-pointer",
                    draggableColumns && "cursor-grab",
                    (sortable || draggableColumns) && "select-none",
                    drag?.key === col.key && "opacity-40",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <th
                      key={col.key}
                      ref={(el) => {
                        if (el) thRefs.current.set(col.key, el);
                        else thRefs.current.delete(col.key);
                      }}
                      style={{ width: col.width }}
                      className={thCls}
                      onClick={
                        sortable
                          ? () => {
                              if (suppressClickRef.current) return;
                              toggleSort(col.key);
                            }
                          : undefined
                      }
                      onPointerDown={
                        draggableColumns
                          ? (e) => startColumnDrag(e, col.key)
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
                            active ? "text-black" : "text-gray-700"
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

                  {visibleColumns.map((col) => (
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
                          <SearchIcon className="text-slate-600" size={13} />

                          <input
                            type="text"
                            value={colQuery[col.key] ?? ""}
                            onChange={(e) =>
                              onColSearch(col.key, e.target.value)
                            }
                            aria-label={`Filter kolom ${colTitle(col)}`}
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
                <TableSkeleton columns={colCount} rows={skeletonRows} />
              )}

              {!showSkeleton && sorted.length === 0 && (
                <tr>
                  <td
                    colSpan={colCount}
                    className="py-6 text-center text-slate-400"
                  >
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400 p-6">
                      <FileX2 size={42} className="text-slate-400" />

                      <span className="text-[12px] font-medium text-slate-500">
                        {filtering && hasData
                          ? "Tidak ada data yang cocok dengan filter."
                          : emptyText}
                      </span>
                    </div>
                  </td>
                </tr>
              )}

              {!showSkeleton &&
                visible.map((row, i) => (
                  <tr
                    key={keyOf(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`
                      hover:bg-zars-100
                      ${onRowClick ? "cursor-pointer" : ""}
                      ${refreshing ? "opacity-60" : ""}
                    `}
                  >
                    {hasSelection && (
                      <td
                        className="text-center border-r border-gray-300"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type={selection === "single" ? "radio" : "checkbox"}
                          checked={selected.has(keyOf(row))}
                          onChange={() => toggleRow(row)}
                          aria-label="Pilih baris"
                        />
                      </td>
                    )}

                    {visibleColumns.map((col) => (
                      <td
                        key={col.key}
                        className={`
                          ${alignCls[col.align ?? "left"]}
                          ${col.className ?? ""}
                        `}
                      >
                        {col.cell
                          ? col.cell(row, i)
                          : (row as any)[col.key] ?? "—"}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>

            {/* Baris ringkasan: dari semua baris hasil filter */}

            {hasSummary && !showSkeleton && sorted.length > 0 && (
              <tfoot>
                <tr>
                  {hasSelection && (
                    <td className="sticky bottom-0 z-10 border-r border-t border-gray-300 bg-slate-100" />
                  )}

                  {visibleColumns.map((col) => {
                    const items = summaryByCol.get(col.key);

                    return (
                      <td
                        key={col.key}
                        className={`sticky bottom-0 z-10 border-t border-slate-300 bg-slate-100 font-semibold ${
                          alignCls[col.align ?? "left"]
                        }`}
                      >
                        {items?.map((s, i) => (
                          <div key={i}>{s.node}</div>
                        ))}
                      </td>
                    );
                  })}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Pagination */}

        {pageSize && sorted.length > 0 && !showSkeleton && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-t border-slate-200 text-[10.5px] text-slate-500 shrink-0">
            <span>
              {(safePage - 1) * pageSize + 1}
              {" - "}
              {Math.min(safePage * pageSize, sorted.length)} dari{" "}
              {sorted.length}
            </span>

            <div className="flex items-center gap-1">
              <button
                className="btn-prev-next"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
              >
                ‹ Prev
              </button>

              <span className="px-1 font-mono">
                {safePage}/{totalPages}
              </span>

              <button
                className="btn-prev-next"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
              >
                Next ›
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Drag kolom: ghost header + garis penanda drop */}
      {drag && (
        <>
          <div
            className="pointer-events-none fixed z-50 flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 shadow-lg"
            style={{ left: drag.x + 12, top: drag.y + 12 }}
          >
            <GripVertical size={12} className="text-slate-500" />
            {colTitle(
              orderedColumns.find((c) => c.key === drag.key) ?? columns[0]
            )}
          </div>

          {drag.line && drag.over && drag.over.key !== drag.key && (
            <div
              className="pointer-events-none fixed z-40 w-0.5 bg-[#1650b0]"
              style={{
                left: drag.line.x - 1,
                top: drag.line.top,
                height: drag.line.height,
              }}
            />
          )}
        </>
      )}
    </>
  );
}