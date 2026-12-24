export interface BreadcrumbItem {
  label: string;
  path?: string;
}

export interface BreadcrumbRoute {
  label: string;
  parents?: BreadcrumbItem[];
}
