import { AgGridReact } from "ag-grid-react";
import styles from "./AgGridTable.module.scss";
import type { AgGridTableProps } from "@/types/AgGridTable.type";
ModuleRegistry.registerModules([AllCommunityModule]);
import { AllCommunityModule, ModuleRegistry } from "ag-grid-community";

export function AgGridTable<T extends object>({ rowData, columnDefs, title, headerActions, height = 480, className = "", defaultColDef, pagination = true, paginationPageSize = 10, ...props}: AgGridTableProps<T>) {
  return (
    <section className={`${styles["ag-grid-table"]} ${className}`} style={{ height }}>
      {(title || headerActions) && (
        <header className={styles["ag-grid-table__header"]}>
          <div>{title}</div>
          <div>{headerActions}</div>
        </header>
      )}
      <div className={styles["ag-grid-table__grid"]}>
        <AgGridReact<T>
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={{
            flex: 1,
            minWidth: 120,
            resizable: true,
            sortable: true,
            filter: true,
            ...defaultColDef,
          }}
          pagination={pagination}
          paginationPageSize={paginationPageSize}
          {...props}
        />
      </div>
    </section>
  );
}
