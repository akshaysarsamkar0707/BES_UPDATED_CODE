import { Link } from "react-router-dom";
import { useState, type FormEvent } from "react";
import styles from "./ForgotPassword.module.scss";
import { errorMessage } from "@/utils/errorParser";
import { useToastStore } from "@/store/toastStore";
import { Input } from "@/components/common/input/Input";
import { authService } from "../../services/auth.service";
import { Button } from "@/components/common/button/Button";
import { OtpInput } from "../../components/otp-input/OtpInput";
import { AuthLayout } from "../../components/auth-layout/AuthLayout";
import { CommonLoader } from "@/components/common/loader/CommonLoader";

import type { RecoveryStep } from "../../types/ForgotPassword.type";

export function ForgotPassword() {
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const addToast = useToastStore((state) => state.add);
  const [step, setStep] = useState<RecoveryStep>("email");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const fields = new FormData(event.currentTarget);
    const value = (name: string) => String(fields.get(name) ?? "");
    setError("");
    setLoading(true);
    let requestStarted = false;

    try {
      switch (step) {
        case "email": {
          const enteredEmail = value("email").trim();
          requestStarted = true;
          await authService.forgot(enteredEmail);
          addToast("Verification code requested.", "success");
          setEmail(enteredEmail);
          setStep("code");
          break;
        }
        case "code": {
          const code = fields.getAll("otpDigit").join("");
          if (!/^\d{6}$/.test(code)) {
            throw new Error("Enter the six-digit verification code.");
          }
          requestStarted = true;
          await authService.verifyOtp(email, code);
          addToast("Verification code accepted.", "success");
          setOtp(code);
          setStep("password");
          break;
        }
        case "password": {
          const password = value("newPassword");
          const confirmation = value("confirmPassword");
          if (password !== confirmation)
            throw new Error("Passwords must match.");
          requestStarted = true;
          await authService.reset(email, otp, password, confirmation);
          addToast("Password reset successfully.", "success");
          setStep("complete");
          break;
        }
        case "complete":
          break;
      }
    } catch (caught) {
      if (requestStarted) addToast(errorMessage(caught), "error");
      else setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  const titles: Record<RecoveryStep, string> = {
    email: "Forgot Password?",
    code: "Verify your email",
    password: "Set a new password",
    complete: "Password reset complete",
  };

  const descriptions: Record<RecoveryStep, string> = {
    email: "Enter the email address associated with your account.",
    code: `Enter the 6-digit code sent to ${email}.`,
    password: "Use at least 6 characters for your new password.",
    complete: "Sign in with your new password.",
  };

  const labels: Record<RecoveryStep, string> = {
    email: "Send code",
    code: "Verify code",
    password: "Reset password",
    complete: "Sign in",
  };

  const buttonContent = loading ? (
    <CommonLoader size="inline" message="Please wait..." />
  ) : (
    labels[step]
  );

  return (
    <AuthLayout title={titles[step]} description={descriptions[step]}>
      {step === "complete" ? (
        <p className={styles["forgot-password--success"]} role="status"> Your password has been reset.</p>
      ) : (
        <form key={step} className={styles["forgot-password"]} onSubmit={handleSubmit}>
          {step === "email" && (
            <Input
              label="Email address"
              name="email"
              type="email"
              placeholder="Enter your email"
              autoComplete="email"
              defaultValue={email}
              required
            />
          )}
          {step === "code" && <OtpInput disabled={loading} />}
          {step === "password" && (
            <>
              {" "}
              <Input
                label="New password"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={6}
                pattern=".*\S.*"
                title="Enter at least 6 characters."
                required
              />{" "}
              <Input
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={6}
                required
              />{" "}
            </>
          )}
          {error && (
            <p className={styles["forgot-password--error"]} role="alert">
              {error}
            </p>
          )}
          <Button
            className={styles["forgot-password__submit"]}
            type="submit"
            disabled={loading}
            aria-busy={loading}
          >
            {buttonContent}
          </Button>
        </form>
      )}
      <div className={styles["forgot-password__actions"]}>
        {(step === "code" || step === "password") && (
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setError("");
              setStep("email");
            }}
          >
            Request a new code
          </button>
        )}
        <Link to="/login">
          {step === "complete" ? "Sign in" : "Back to sign in"}
        </Link>
      </div>
    </AuthLayout>
  );
}
