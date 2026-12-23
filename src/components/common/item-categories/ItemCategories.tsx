import type { ItemCategoriesProps } from '@/types/ItemCategories.type';
import styles from "./ItemCategories.module.scss";
export function ItemCategories({ categories }: ItemCategoriesProps) { if (!categories.length) return <p className={styles["item-categories__empty"]}>No categories available</p>; return <ul className={styles["item-categories"]}>{categories.map((category, index) => { const item = typeof category === 'string' ? { name: category } : category; return <li key={`${item.name}-${index}`}>{item.name}{item.value != null && <> ? Value: {item.value}</>}</li>; })}</ul>; }

export type { ItemCategory } from '@/types/ItemCategories.type';
