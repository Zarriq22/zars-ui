import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import './datagrid.css';
import { useState } from 'react';
import { flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel, useReactTable, } from '@tanstack/react-table';
export function DataGrid({ data, columns, pageSize = 10 }) {
    const [sorting, setSorting] = useState([]);
    const table = useReactTable({
        data,
        columns,
        state: { sorting },
        onSortingChange: setSorting,
        getCoreRowModel: getCoreRowModel(),
        getSortedRowModel: getSortedRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        initialState: { pagination: { pageSize } },
    });
    return (_jsxs("div", { className: "ui-grid", children: [_jsxs("table", { className: "ui-grid__table", children: [_jsx("thead", { children: table.getHeaderGroups().map((hg) => (_jsx("tr", { children: hg.headers.map((h) => (_jsxs("th", { onClick: h.column.getToggleSortingHandler(), className: h.column.getCanSort() ? 'is-sortable' : '', children: [flexRender(h.column.columnDef.header, h.getContext()), { asc: ' ▲', desc: ' ▼' }[h.column.getIsSorted()] ?? null] }, h.id))) }, hg.id))) }), _jsx("tbody", { children: table.getRowModel().rows.map((row) => (_jsx("tr", { children: row.getVisibleCells().map((cell) => (_jsx("td", { children: flexRender(cell.column.columnDef.cell, cell.getContext()) }, cell.id))) }, row.id))) })] }), _jsxs("div", { className: "ui-grid__pager", children: [_jsx("button", { onClick: () => table.previousPage(), disabled: !table.getCanPreviousPage(), children: "Prev" }), _jsxs("span", { children: [table.getState().pagination.pageIndex + 1, " / ", table.getPageCount()] }), _jsx("button", { onClick: () => table.nextPage(), disabled: !table.getCanNextPage(), children: "Next" })] })] }));
}
//# sourceMappingURL=DataGrid.js.map