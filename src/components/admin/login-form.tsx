"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { loginAction } from "@/app/admin/actions";
import { loginSchema, type LoginInput } from "@/lib/validation/season-setup";
import { CelLogo, CelMark } from "@/components/brand/cel-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { FormField, Input } from "@/components/ui/input";

export function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      const result = await loginAction(values);
      if (!result.ok) {
        setServerError(result.error);
        return;
      }
      toast.success(`Welcome back, ${result.data.name.split(" ")[0]}`);
      router.replace("/admin");
      router.refresh();
    } catch (error) {
      console.error("[admin-login] sign-in request failed", error);
      setServerError(
        "Sign-in could not be completed. Check your connection and try again in a moment.",
      );
    }
  });

  return (
    <div className="relative grid min-h-dvh lg:grid-cols-[1.05fr_0.95fr]">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-line p-10 lg:flex xl:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="bg-grid absolute inset-0 opacity-70 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]" />
          <div className="animate-drift absolute -top-24 -left-16 size-[30rem] rounded-full bg-brand/30 blur-[120px]" />
          <div className="absolute right-[-10%] bottom-[-10%] size-[24rem] rounded-full bg-volt/[0.08] blur-[110px]" />
        </div>

        <CelLogo />

        <div className="max-w-lg">
          <p className="eyebrow">Admin console</p>
          <h1 className="heading-display mt-4 text-5xl font-bold text-ink xl:text-6xl">
            Run the league.
            <br />
            <span className="text-gradient-volt">Protect the game.</span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted">
            Season setup, draws, fixtures, results, complaints and championship points — all
            managed from one console with server-enforced permissions and a full audit trail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-faint">
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-volt" aria-hidden="true" /> Role-based access
          </span>
          <span className="flex items-center gap-2">
            <LockKeyhole className="size-4 text-volt" aria-hidden="true" /> Server-verified sessions
          </span>
          <span className="flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-volt" aria-hidden="true" /> Every action audit-logged
          </span>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex flex-col justify-center px-4 py-12 sm:px-10 lg:px-14">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 lg:hidden">
          <div className="bg-grid absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_60%)]" />
          <div className="absolute -top-20 left-1/2 size-80 -translate-x-1/2 rounded-full bg-brand/25 blur-[100px]" />
        </div>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <CelLogo />
          </div>

          <div className="mb-8 hidden items-center gap-3 lg:flex">
            <span className="flex size-11 items-center justify-center rounded-2xl border border-line bg-white/[0.04] text-volt">
              <LockKeyhole className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-ink">Sign in</h2>
              <p className="text-sm text-muted">Authorised administrators only.</p>
            </div>
          </div>
          <div className="mb-8 lg:hidden">
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink">Admin sign in</h2>
            <p className="mt-1 text-sm text-muted">Authorised administrators only.</p>
          </div>

          <form onSubmit={onSubmit} noValidate className="space-y-5">
            {serverError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
              >
                <LockKeyhole className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {serverError}
              </div>
            )}

            <FormField label="Email address" htmlFor="email" error={errors.email?.message} required>
              <Input
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@campusel.gg"
                aria-invalid={Boolean(errors.email) || undefined}
                {...register("email")}
              />
            </FormField>

            <FormField label="Password" htmlFor="password" error={errors.password?.message} required>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••••"
                  className="pr-12"
                  aria-invalid={Boolean(errors.password) || undefined}
                  {...register("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition-colors hover:bg-white/[0.06] hover:text-ink"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </FormField>

            <Button type="submit" size="lg" variant="primary" className="w-full" loading={isSubmitting}>
              {isSubmitting ? "Signing in…" : "Sign in to console"}
            </Button>
          </form>

          <div className="mt-8 flex items-center justify-between gap-4 border-t border-line pt-5 text-xs text-faint">
            <Link href="/" className="inline-flex items-center gap-1.5 transition-colors hover:text-ink">
              <ArrowLeft className="size-3.5" aria-hidden="true" /> Back to the site
            </Link>
            <span className="flex items-center gap-1.5">
              <CelMark className="size-4" /> CEL Operations
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
