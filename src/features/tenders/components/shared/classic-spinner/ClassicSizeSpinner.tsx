import type { ClassicSizeSpinnerProps } from "@/features/tenders/types/ClassicSizeSpinner.type";
import React from "react";
import styles from "./ClassicSizeSpinner.module.scss";

const ClassicSizeSpinner: React.FC<ClassicSizeSpinnerProps> = ({
  color = "black",
}) => {
  const className = [
    styles.loader,
    color === "white" && styles.loaderWhite,
    color === "success" && styles.loaderSuccess,
  ]
    .filter(Boolean)
    .join(" ");

  return <div className={className} />;
};

export default ClassicSizeSpinner;
