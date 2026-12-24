import styles from "./itemCategoriesModal.module.scss";

export interface ItemCategoryItem {
  name: string;
  quantity?: string | number | null;
  value?: string | number | null;
}

interface ItemCategoriesModalProps {
  categories: Array<string | ItemCategoryItem>;
}

const ItemCategoriesModal = ({ categories }: ItemCategoriesModalProps) => {
  return (
    <div className={styles.categoriesList}>
      {categories && categories.length > 0 ? (
        categories.map((category, index) => {
          const item =
            typeof category === "string"
              ? { name: category, quantity: null, value: null }
              : category;

          return (
            <div key={`${item.name}-${index}`} className={styles.categoryItem}>
              <div className={styles.categoryIcon}>
                <i className="pi pi-box" aria-hidden="true" />
              </div>
              <div className={styles.categoryContent}>
                <p>{item.name}</p>
                {item.value !== null && item.value !== undefined && (
                  <span>Value: {item.value}</span>
                )}
              </div>
            </div>
          );
        })
      ) : (
        <p className={styles.emptyMessage}>No categories available</p>
      )}
    </div>
  );
};

export default ItemCategoriesModal;
