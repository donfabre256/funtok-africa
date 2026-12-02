import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/funtok/Logo";
import { Button } from "@/components/ui/button";
import { authFeedback } from "@/lib/auth-feedback";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Funtok" },
      { name: "description", content: "Sign in to Funtok to post, like and chat." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      toast.error("Please enter your email and password");
      return;
    }
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }

    setBusy(true);
    try {
      if (mode === "in") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          toast.error(authFeedback(error));
          return;
        }

        if (data?.session) {
          toast.success("Welcome back!");
          navigate({ to: "/" });
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
        });

        if (error) {
          toast.error(authFeedback(error));
          return;
        }

        if (data?.session) {
          toast.success("Welcome to Funtok!");
          navigate({ to: "/" });
        } else {
          // If Supabase created the user without an active session, auto-login with credentials
          const login = await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

          if (login.data?.session) {
            toast.success("Welcome to Funtok!");
            navigate({ to: "/" });
          } else {
            toast.success("Account created! You can now sign in.");
            setMode("in");
          }
        }
      }
    } catch (err: unknown) {
      toast.error(authFeedback({ message: err instanceof Error ? err.message : "Authentication failed" }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6">
      <Logo />
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="w-full max-w-sm space-y-3">
        <input aria-label="Email address" disabled={busy} value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" autoCapitalize="none" autoCorrect="off" placeholder="Email address" className="w-full rounded-lg bg-secondary px-4 py-3 outline-none focus:ring-2 focus:ring-ring text-foreground placeholder:text-muted-foreground" />
        <input aria-label="Password" disabled={busy} value={password} onChange={(e) => setPassword(e.target.value)} type="password" autoComplete={mode === "in" ? "current-password" : "new-password"} placeholder="Password" className="w-full rounded-lg bg-secondary px-4 py-3 outline-none focus:ring-2 focus:ring-ring text-foreground placeholder:text-muted-foreground" />
        <Button type="submit" disabled={busy} className="h-12 w-full font-semibold shadow-glow">
          {busy ? "Please wait…" : mode === "in" ? "Sign in" : "Create account"}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setMode(mode === "in" ? "up" : "in")} className="h-auto w-full whitespace-normal text-center text-sm text-muted-foreground py-2">
          {mode === "in" ? "New to Funtok? Create an account" : "Already have an account? Sign in"}
        </Button>
      </form>
    </div>
  );
}
