"use client";
import { SupportLinks } from "@/components/support-links";
import { useState } from "react";
import { Button } from "@/components/ui/button";
export function SignInForm({ children }: { children: React.ReactNode }) {
  const [error, setError] = useState("");
  return (
    <form
      className="portal-login"
      method="post"
      action="/portal/sign-in"
      noValidate
      onSubmit={(event) => {
        const field = event.currentTarget.elements.namedItem(
          "email",
        ) as HTMLInputElement;
        field.value = field.value.trim();
        if (
          !field.validity.valid ||
          !/^.+@[^@\s]+\.[^@\s]+$/.test(field.value)
        ) {
          event.preventDefault();
          setError(
            field.value
              ? "Enter a complete email address."
              : "Enter your email address.",
          );
          field.focus();
        }
      }}
    >
      <label htmlFor="portal-email">Email address</label>
      <input
        type="email"
        id="portal-email"
        name="email"
        autoComplete="email"
        required
        maxLength={254}
        aria-invalid={!!error}
        aria-describedby="portal-email-help"
        onInput={() => setError("")}
      />
      <p id="portal-email-help" role="alert">
        {error}
      </p>
      <Button>Send sign-in link</Button>
      {children}
      <SupportLinks />
    </form>
  );
}
