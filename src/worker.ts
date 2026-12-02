import createApp from "./app.js";
import {
  CERTIFICATE_CHECK_CRON,
  runScheduledCertificateChecks,
} from "./certificateCron.js";
import type { Bindings } from "./config.js";
import { runScheduledChecks } from "./cron.js";
import { logger } from "./lib/logger.js";

/**
 * Cloudflare Worker entry point.
 *
 * A Hono app's `fetch(request, env, ctx)` signature is exactly the Workers
 * `ExportedHandler.fetch` signature. It is wrapped here so the same module can
 * also export a `scheduled` handler for the cron triggers in `wrangler.jsonc`.
 * Bindings (vars + secrets) are read from `env` inside the app/cron code.
 */

const app = createApp();

export { app };

export default {
  fetch: (request: Request, env: Bindings, ctx: ExecutionContext) =>
    app.fetch(request, env, ctx),

  async scheduled(
    controller: ScheduledController,
    env: Bindings,
    ctx: ExecutionContext,
  ) {
    // ScheduledController only exposes cron/scheduledTime/noRetry — there is
    // no `colo`. Pass an optional REGION var through if you want to tag rows.
    // The two cron expressions in wrangler.jsonc dispatch to separate runners
    // so the certificate calls never eat the health-check subrequest budget.
    const run =
      controller.cron === CERTIFICATE_CHECK_CRON
        ? runScheduledCertificateChecks(env)
        : runScheduledChecks(env, env.REGION);

    ctx.waitUntil(
      run.catch((error) => {
        logger.fatal(error, "Scheduled check run failed");
      }),
    );
  },
} satisfies ExportedHandler<Bindings>;
