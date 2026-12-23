export interface ItemCategory { name: string; quantity?: string | number | null; value?: string | number | null }
export interface ItemCategoriesProps { categories: Array<string | ItemCategory> }
