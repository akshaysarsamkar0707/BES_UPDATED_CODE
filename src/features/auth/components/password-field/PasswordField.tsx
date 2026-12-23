import { useState } from "react";
import { Eye, EyeOff } from "@/constants/Icons";
import styles from "./PasswordField.module.scss";
import { Input } from "@/components/common/input/Input";
import type { PasswordFieldProps } from '../../types/PasswordField.type';

export function PasswordField({ autoComplete, minLength }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={styles["password-field__password"]}>
      <Input
        label="Password"
        name="password"
        type={visible ? "text" : "password"}
        placeholder="Enter your password"
        autoComplete={autoComplete}
        minLength={minLength}
        required
      />
      <button
        className={styles["password-field__toggle"]}
        type="button"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? "Hide password" : "Show password"}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}
