export function refuseOfflineWorker(hostname: string, isProd: boolean, framed: boolean, disabled: boolean) {
  const host = hostname.toLowerCase();
  const lovableDomain = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const label = host.split(".")[0] ?? "";
  return !isProd || framed || disabled ||
    (lovableDomain && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) || /^project--.+-dev$/.test(label))) ||
    /(^|\.)(lovableproject\.com|lovableproject-dev\.com|beta\.lovable\.dev)$/.test(host);
}

export async function registerOfflineWorker() {
  // APK assets are already local; a web worker must not replace their version.
  if (import.meta.env["VITE_NATIVE_BUILD"] === "true") return;
  if (!("serviceWorker" in navigator)) return;

  try {
    const refused = refuseOfflineWorker(
      window.location.hostname,
      import.meta.env.PROD,
      window.self !== window.top,
      new URLSearchParams(window.location.search).get("sw") === "off",
    );

    if (refused) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations
          .filter((registration) =>
            [registration.active, registration.waiting, registration.installing].some(
              (worker) => worker && new URL(worker.scriptURL).pathname === "/sw.js",
            ),
          )
          .map((registration) => registration.unregister()),
      );
      return;
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        const done = () => {
          navigator.serviceWorker.removeEventListener("controllerchange", done);
          resolve();
        };
        navigator.serviceWorker.addEventListener("controllerchange", done, { once: true });
        setTimeout(done, 5000);
      });
    }

    if (navigator.serviceWorker.controller && navigator.onLine) {
      const cache = await caches.open(`workbox-runtime-${new URL("/", registration.scope).href}`);
      for (const path of ["/", "/chat"]) {
        if (!await cache.match(path)) {
          const response = await fetch(path, { credentials: "omit" });
          if (response.ok) await cache.put(path, response);
        }
      }
    }
  } catch {
    // Fail silently in native wrapper to avoid crashing startup
  }
}
