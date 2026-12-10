import './datagrid.css';
import { type ColumnDef } from '@tanstack/react-table';
export interface DataGridProps<T> {
    data: T[];
    columns: ColumnDef<T, any>[];
    pageSize?: number;
}
export declare function DataGrid<T>({ data, columns, pageSize }: DataGridProps<T>): import("react").JSX.Element;
