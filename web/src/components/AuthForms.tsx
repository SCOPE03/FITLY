"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button, Field, Input, Notice } from "@/components/ui";
import { api, postJson } from "@/lib/client";
import { BrandLogo } from "@/components/BrandLogo";

function FormTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-8">
      <BrandLogo className="mb-10 w-[220px]" />
      <h1 className="text-[28px] font-semibold leading-tight tracking-[-.035em]">
        {title}
      </h1>
      <p className="mt-3 text-[14px] leading-relaxed text-[#ababaa]">{sub}</p>
    </div>
  );
}

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await postJson("/api/auth/login", { email, password });
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setLoading(false);
    }
  }

  return (
    <div>
      <FormTitle title="Sign in" sub="Continue to your wardrobe." />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field label="Email" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
          />
        </Field>
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label
              htmlFor="login-password"
              className="text-[12.5px] font-semibold text-ink/80"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-[12px] font-semibold text-accent hover:text-accent-dark"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />
        </div>
        <Button
          type="submit"
          size="lg"
          loading={loading}
          className="mt-2 w-full"
        >
          Sign in
        </Button>
        <p className="pt-1 text-center text-[13px] text-muted">
          Do not have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-accent hover:text-accent-dark"
          >
            Create account
          </Link>
        </p>
      </form>
    </div>
  );
}

export function SignupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await postJson("/api/auth/signup", { name, email, password });
      router.push("/wardrobe/new");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create your account.",
      );
      setLoading(false);
    }
  }

  return (
    <div>
      <FormTitle
        title="Create account"
        sub="Save your clothes and build outfits from them."
      />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field
          label="Name"
          htmlFor="signup-name"
          hint="optional · only your first name shows on shared looks"
        >
          <Input
            id="signup-name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
          />
        </Field>
        <Field label="Email" htmlFor="signup-email">
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Enter your email"
          />
        </Field>
        <Field
          label="Password"
          htmlFor="signup-password"
          hint="8+ characters, a letter and a number"
        >
          <Input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choose a password"
          />
        </Field>
        <Field label="Confirm password" htmlFor="signup-confirm">
          <Input
            id="signup-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Repeat the password"
          />
        </Field>
        <Button
          type="submit"
          size="lg"
          loading={loading}
          className="mt-2 w-full"
        >
          Create my account
        </Button>
        <p className="pt-1 text-center text-[13px] text-muted">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-semibold text-accent hover:text-accent-dark"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}

export function ForgotForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    message: string;
    delivery: string;
    resetUrl?: string;
    emailConfigured: boolean;
  } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await postJson<{
        message: string;
        delivery: string;
        resetUrl?: string;
        emailConfigured: boolean;
      }>("/api/auth/forgot", { email });
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start password recovery.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <FormTitle
        title="Password recovery"
        sub="Tell us your email and we will help you set a new password."
      />
      {result ? (
        <div className="space-y-4">
          <Notice tone={result.delivery === "email" ? "success" : "warn"}>
            {result.message}
          </Notice>
          {result.resetUrl ? (
            <div className="rounded-2xl bg-paper p-4">
              <p className="text-[12px] font-semibold text-muted">
                Your reset link
              </p>
              <a
                href={result.resetUrl}
                className="mt-2 block break-all text-[13px] leading-relaxed font-medium text-accent underline underline-offset-4"
              >
                {result.resetUrl}
              </a>
              <p className="mt-2 text-xs text-muted">
                The link works once and expires in one hour. Email delivery is
                not connected in this environment.
              </p>
            </div>
          ) : null}
          <Link
            href="/login"
            className="inline-block text-[13px] font-semibold text-accent hover:text-accent-dark"
          >
            Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Field label="Email" htmlFor="forgot-email">
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
            />
          </Field>
          <Button type="submit" size="lg" loading={loading} className="w-full">
            Send reset link
          </Button>
          <p className="pt-1 text-center text-[13px] text-muted">
            Remembered it?{" "}
            <Link
              href="/login"
              className="font-semibold text-accent hover:text-accent-dark"
            >
              Sign in
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

export function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await api("/api/auth/reset", {
        method: "POST",
        body: JSON.stringify({ token, password }),
      });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reset your password.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <FormTitle
        title="Choose a new password"
        sub="Your reset link is single-use. You will need to sign in again on your devices."
      />
      {!token ? (
        <Notice tone="error">
          This page needs a reset link. Request one from the forgot password
          page.
        </Notice>
      ) : done ? (
        <div className="space-y-4">
          <Notice tone="success">
            Your password is updated. You can sign in now.
          </Notice>
          <Link
            href="/login"
            className="inline-flex text-[13.5px] font-semibold text-accent hover:text-accent-dark"
          >
            Go to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Field
            label="New password"
            htmlFor="reset-password"
            hint="8+ characters, a letter and a number"
          >
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Choose a new password"
            />
          </Field>
          <Field label="Confirm new password" htmlFor="reset-confirm">
            <Input
              id="reset-confirm"
              type="password"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Repeat the password"
            />
          </Field>
          <Button type="submit" size="lg" loading={loading} className="w-full">
            Save new password
          </Button>
        </form>
      )}
    </div>
  );
}
