import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "uptime-watch",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-03",
    // The web Worker calls the API Worker through its public URL. Both live
    // under the same *.workers.dev zone, and Workers blocks same-zone
    // Worker-to-Worker fetches with error 1042 unless this flag is set.
    compatibilityFlags: ["global_fetch_strictly_public"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      VINEXT_KV_CACHE: bindings.kv(),
    },
  }),
});
