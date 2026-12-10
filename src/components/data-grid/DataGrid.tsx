"use client"

import { useMemo, useState, type ReactNode } from "react"

export type DataGridColumn<T> = {
  key: string
  label: string
  sortable?: boolean
  filterable?: boolean
  render: (row: T) => ReactNode
  sortValue?: (row: T) => string | number | null | undefined
  filterValue?: (row: T) => string
  align?: "left" | "right" | "center"
  className?: string
  thClassName?: string
}

export interface DataGridProps<T> {
  data: T[]
  columns: DataGridColumn<T>[]
  rowKey: (row: T) => string | number
  pageSize?: number
  emptyMessage?: string
}

export function DataGrid<T>({
  data,
  columns,
  rowKey,
  pageSize = 10,
  emptyMessage = "Tidak ada data.",
}: DataGridProps<T>) {
  const [sort, setSort] = useState<{
    key: string
    dir: "asc" | "desc"
  } | null>(null)

  const [filters, setFilters] = useState<Record<string, string>>({})
  const [page, setPage] = useState(0)

  const hasFilterRow = columns.some((column) => column.filterable)

  const filteredData = useMemo(() => {
    let result = [...data]

    result = result.filter((row) =>
      columns.every((column) => {
        const term = filters[column.key]?.trim().toLowerCase()

        if (!column.filterable || !term) return true

        const value = column.filterValue
          ? column.filterValue(row)
          : String(
              column.sortValue?.(row) ??
              (row as Record<string, unknown>)[column.key] ??
              ""
            )

        return value.toLowerCase().includes(term)
      })
    )

    if (sort) {
      const column = columns.find((item) => item.key === sort.key)

      if (column) {
        result.sort((a, b) => {
          const va = column.sortValue
            ? column.sortValue(a)
            : (a as Record<string, unknown>)[column.key] as
                string | number | null | undefined

          const vb = column.sortValue
            ? column.sortValue(b)
            : (b as Record<string, unknown>)[column.key] as
                string | number | null | undefined

          if (va == null || va === "") return vb == null || vb === "" ? 0 : 1
          if (vb == null || vb === "") return -1

          const comparison =
            typeof va === "number" && typeof vb === "number"
              ? va - vb
              : String(va).localeCompare(String(vb), undefined, {
                  numeric: true,
                  sensitivity: "base",
                })

          return sort.dir === "asc" ? comparison : -comparison
        })
      }
    }

    return result
  }, [data, columns, filters, sort])

  const totalPages = Math.ceil(filteredData.length / pageSize)

  const currentPage = Math.min(
    page,
    Math.max(0, totalPages - 1)
  )

  const paginatedData = useMemo(
    () =>
      filteredData.slice(
        currentPage * pageSize,
        (currentPage + 1) * pageSize
      ),
    [filteredData, currentPage, pageSize]
  )

  function toggleSort(key: string) {
    setSort((previous) => {
      if (!previous || previous.key !== key) {
        return { key, dir: "asc" }
      }

      if (previous.dir === "asc") {
        return { key, dir: "desc" }
      }

      return null
    })

    setPage(0)
  }

  function updateFilter(key: string, value: string) {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }))

    setPage(0)
  }

  function alignClass(align?: DataGridColumn<T>["align"]) {
    if (align === "right") return "text-right"
    if (align === "center") return "text-center"
    return "text-left"
  }

  return (
    <div className="ui-grid">
      <div className="ui-grid__wrapper">
        <table className="ui-grid__table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={`${alignClass(column.align)} ${column.thClassName ?? ""}`}
                >
                  {column.sortable !== false ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                    >
                      {column.label}
                      {" "}
                      {sort?.key === column.key
                        ? sort.dir === "asc" ? "↑" : "↓"
                        : "↕"}
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              ))}
            </tr>

            {hasFilterRow && (
              <tr>
                {columns.map((column) => (
                  <th key={column.key}>
                    {column.filterable && (
                      <input
                        value={filters[column.key] ?? ""}
                        onChange={(event) =>
                          updateFilter(column.key, event.target.value)
                        }
                        placeholder="Filter..."
                      />
                    )}
                  </th>
                ))}
              </tr>
            )}
          </thead>

          <tbody>
            {paginatedData.length > 0 ? (
              paginatedData.map((row) => (
                <tr key={rowKey(row)}>
                  {columns.map((column) => (
                    <td
                      key={column.key}
                      className={`${alignClass(column.align)} ${column.className ?? ""}`}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length}>
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="ui-grid__pager">
        <span>
          {filteredData.length === 0
            ? "0 data"
            : `${currentPage * pageSize + 1}–${Math.min(
                (currentPage + 1) * pageSize,
                filteredData.length
              )} dari ${filteredData.length} data`}
        </span>

        <div>
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setPage((previous) => Math.max(0, previous - 1))}
          >
            Prev
          </button>

          <span>
            {totalPages === 0 ? 0 : currentPage + 1} / {totalPages}
          </span>

          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() =>
              setPage((previous) => Math.min(previous + 1, totalPages - 1))
            }
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
}
