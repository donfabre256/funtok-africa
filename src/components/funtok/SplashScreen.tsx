import { useEffect, useState } from "react";
import { Sparkle } from "lucide-react";

export function SplashScreen() {
  // Synchronous check so tabs never show a single frame of the logo:
  const [stage, setStage] = useState<"logo" | "text" | "tagline" | "fadeout" | "done">(() => {
    if (typeof window !== "undefined") {
      try {
        if (sessionStorage.getItem("funtok_splash_seen") || localStorage.getItem("funtok_splash_seen")) {
          return "done";
        }
      } catch {}
    }
    return "logo";
  });

  const [hydrated, setHydrated] = useState(false);
  const splashFinished = stage === "done";

  useEffect(() => setHydrated(true), []);

  useEffect(() => {
    if (splashFinished) return;
    try {
      sessionStorage.setItem("funtok_splash_seen", "1");
      localStorage.setItem("funtok_splash_seen", "1");
    } catch {}

    const t1 = setTimeout(() => setStage("text"), 250);
    const t2 = setTimeout(() => setStage("tagline"), 650);
    const t3 = setTimeout(() => setStage("fadeout"), 2200);
    const t4 = setTimeout(() => setStage("done"), 2700);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [splashFinished]);

  if (!hydrated || stage === "done") return null;

  const isFadingOut = stage === "fadeout";
  const showText = stage === "text" || stage === "tagline" || stage === "fadeout";
  const showTagline = stage === "tagline" || stage === "fadeout";

  return (
    <div
      aria-hidden="true"
      className={`splash-screen fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background px-4 transition-opacity duration-500 ease-out select-none pointer-events-none ${
        isFadingOut ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-col items-center justify-center gap-4">
        <div className="relative flex h-24 w-24 items-center justify-center rounded-[28px] bg-brand shadow-glow transition-transform duration-700 ease-out">
          <Sparkle className="h-12 w-12 fill-primary-foreground text-primary-foreground drop-shadow-md" />
          <span className="absolute -bottom-1 left-3 h-3 w-3 rotate-45 bg-accent" />
        </div>

        <div className="overflow-hidden pt-1">
          <h1
            className={`font-display text-4xl font-extrabold text-foreground transition-all duration-700 ease-out ${
              showText
                ? "translate-y-0 opacity-100 scale-100"
                : "translate-y-4 opacity-0 scale-95"
            }`}
          >
            Funtok
          </h1>
        </div>

        <div className="min-h-12 text-center">
          {showTagline && (
            <p className="splash-tagline flex flex-wrap justify-center gap-x-1.5 text-sm font-semibold">
              {"Infinite happiness and save data".split(" ").map((word, index) => (
                <span key={word} className={`splash-word ${index < 2 ? "text-accent" : "text-primary"}`}>{word}</span>
              ))}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
