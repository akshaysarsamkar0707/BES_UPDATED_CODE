import { Link } from "react-router-dom";
import styles from "./Register.module.scss";
import { useState, type FormEvent } from "react";
import { errorMessage } from "@/utils/errorParser";
import { useToastStore } from "@/store/toastStore";
import { Input } from "@/components/common/input/Input";
import { authService } from "../../services/auth.service";
import { Button } from "@/components/common/button/Button";
import { AuthLayout } from "../../components/auth-layout/AuthLayout";
import { PasswordField } from "../../components/password-field/PasswordField";

export function Register() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const addToast = useToastStore((state) => state.add);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "");
    setError("");
    setLoading(true);
    let requestStarted = false;
    try {
      if (value("password") !== value("confirmPassword")) {
        throw new Error("Passwords must match.");
      }
      requestStarted = true;
      await authService.register({
        personName: value("personName").trim(),
        companyName: value("companyName").trim(),
        email: value("email").trim(),
        mobileNumber: Number(value("mobileNumber")),
        password: value("password"),
        roleId: 1,
      });
      setComplete(true);
      addToast("Account created. You can now sign in.", "success");
    } catch (caught) {
      if (requestStarted) addToast(errorMessage(caught), "error");
      else setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Create Account" wide>
      {complete ? (
        <p className={styles["register--success"]} role="status">Your account is ready. You can now sign in.</p>
      ) : (
        <form className={`${styles["register"]} ${styles["register--registration"]}`} onSubmit={handleSubmit}>
          <Input label="Name" name="personName" placeholder="Enter your name" autoComplete="name" pattern=".*\S.*" required />
          <Input label="Company name" name="companyName" placeholder="Enter your company name" autoComplete="organization" pattern=".*\S.*" required />
          <Input label="Email address" name="email" type="email" placeholder="Enter your email" autoComplete="email" required />
          <Input label="Mobile number" name="mobileNumber" type="tel" inputMode="numeric" placeholder="Enter your mobile number" autoComplete="tel" pattern="[0-9]{4,15}" maxLength={15} title="Enter 4 to 15 digits." required />
          <PasswordField autoComplete="new-password" minLength={6} pattern=".*\S.*" title="Enter at least 6 characters." />
          <Input label="Confirm password" name="confirmPassword" type="password" placeholder="Re-enter your password" autoComplete="new-password" minLength={6} required />
          {error && <p className={`${styles["register--error"]} ${styles["register--full"]}`} role="alert">{error}</p>}
          <Button className={`${styles["register__submit"]} ${styles["register--full"]}`} type="submit" loading={loading}>Create account</Button>
        </form>
      )}
      <div className={styles["register__actions"]}><Link to="/login">{complete ? "Sign in" : "Back to sign in"}</Link></div>
    </AuthLayout>
  );
}
