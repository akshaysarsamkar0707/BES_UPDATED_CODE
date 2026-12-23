import styles from "./OtpInput.module.scss";
import { useRef, useState, type KeyboardEvent } from "react";
import type { OtpInputProps } from "../../types/OtpInput.type";

export function OtpInput({ disabled }: OtpInputProps) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  function focus(index: number) {
    inputs.current[index]?.focus();
    inputs.current[index]?.select();
  }

  function update(index: number, value: string) {
    const numbers = value.replace(/\D/g, "").slice(0, 6);
    if (value && !numbers) return;
    const start = numbers.length === 6 ? 0 : index;
    setDigits((current) => {
      const next = [...current];
      if (!numbers) next[start] = "";
      else
        [...numbers].slice(0, 6 - start).forEach((digit, offset) => {
          next[start + offset] = digit;
        });
      return next;
    });
    if (numbers) focus(Math.min(start + numbers.length, 5));
  }

  function keyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      focus(index + (event.key === "ArrowLeft" ? -1 : 1));
    }
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      event.preventDefault();
      update(index - 1, "");
      focus(index - 1);
    }
  }
  return (
    <fieldset className={styles["otp-input"]} disabled={disabled}>
      <legend>Verification code</legend>
      <div className={styles["otp-input__inputs"]}>
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(node) => {
              inputs.current[index] = node;
            }}
            name="otpDigit"
            value={digit}
            inputMode="numeric"
            autoComplete={index === 0 ? "one-time-code" : "off"}
            aria-label={`Verification digit ${index + 1} of 6`}
            pattern="[0-9]"
            required
            onChange={(event) => update(index, event.target.value)}
            onKeyDown={(event) => keyDown(event, index)}
            onPaste={(event) => {  event.preventDefault();  update(index, event.clipboardData.getData("text"));}}
            onFocus={(event) => event.currentTarget.select()}
          />
        ))}
      </div>
    </fieldset>
  );
}
