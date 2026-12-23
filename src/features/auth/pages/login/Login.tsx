import styles from "./Login.module.scss";
import { useAuth } from "@/hooks/useAuth";
import { useState, type FormEvent } from "react";
import { safeRedirect } from "@/utils/navigation";
import { useToastStore } from "@/store/toastStore";
import { errorMessage } from "@/utils/errorParser";
import { Input } from "@/components/common/input/Input";
import { Button } from "@/components/common/button/Button";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLayout } from "../../components/auth-layout/AuthLayout";
import { CommonLoader } from "@/components/common/loader/CommonLoader";
import { PasswordField } from "../../components/password-field/PasswordField";

export function Login() {

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const addToast = useToastStore((state) => state.add);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const fields = new FormData(event.currentTarget);
    setLoading(true);
    try {
      await login({ email: String(fields.get("email") ?? "").trim(), password: String(fields.get("password") ?? ""),});
      addToast("Sign in successful.", "success");
      const state: unknown = location.state;
      const from = state && typeof state === "object" && "from" in state ? state.from : "/dashboard";
      navigate(safeRedirect(from), { replace: true });
    } catch (caught) {
      addToast(errorMessage(caught), "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="Welcome Back" description="Sign in to continue">
      <form className={styles["login"]} onSubmit={handleSubmit}>
        <Input label="Email address" name="email" type="email" placeholder="Enter your email" autoComplete="email" required />
        <PasswordField autoComplete="current-password" />
        <div className={styles["login__options"]}><Link to="/forgot-password">Forgot Password?</Link></div>
        <Button className={styles["login__submit"]} type="submit" disabled={loading} aria-busy={loading}>
          {loading ? <CommonLoader size="inline" message="Signing in..." /> : "Sign In"}
        </Button>
      </form>
      <div className={styles["login__actions"]}><Link to="/register">Create Account</Link></div>
    </AuthLayout>
  );
}
