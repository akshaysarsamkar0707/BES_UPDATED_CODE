import type { ColDef } from 'ag-grid-community';
import type { AgGridReactProps } from 'ag-grid-react';
import type { CSSProperties, ReactNode } from 'react';
export interface AgGridTableProps<T extends object> extends Omit<AgGridReactProps<T>, 'rowData' | 'columnDefs'> { rowData: T[]; columnDefs: ColDef<T>[]; title?: ReactNode; headerActions?: ReactNode; height?: CSSProperties['height']; className?: string }
