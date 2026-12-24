import type { CustomSkeletonProps } from "@/features/tenders/types/CustomSkeleton.type";
import styles from './CustomSkeleton.module.scss';

const CustomSkeleton = ({ className = "" }: CustomSkeletonProps) => {
    return(
        <span className={`${styles.valueSkeleton} ${className}`} aria-hidden="true" />
    )
};

export default CustomSkeleton;
