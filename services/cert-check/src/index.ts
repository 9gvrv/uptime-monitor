import { timingSafeEqual } from "node:crypto";
import type { AddressInfo } from "node:net";
import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { checkCertificate } from "./tlsCheck.ts";
import { checkRequestSchema, HostNotAllowedError } from "./validate.ts";

const MAX_CONCURRENT_CHECKS = 5;

// Hand-off semaphore: releaseSlot passes the free slot straight to the next
// waiter so no new request can slip in and exceed the cap.
let activeChecks = 0;
const waiting: Array<() => void> = [];

async function acquireSlot(): Promise<void> {
  if (activeChecks < MAX_CONCURRENT_CHECKS) {
    activeChecks += 1;
    return;
  }
  await new Promise<void>((resolve) => waiting.push(resolve));
}

function releaseSlot(): void {
  const next = waiting.shift();
  if (next) next();
  else activeChecks -= 1;
}

async function withCheckSlot<T>(check: () => Promise<T>): Promise<T> {
  await acquireSlot();
  try {
    return await check();
  } finally {
    releaseSlot();
  }
}

export function createApp(secret: string) {
  const secretBytes = Buffer.from(secret, "utf8");
  const app = new Hono();

  app.onError((error, c) => {
    console.error("[cert-check] unexpected error", error);
    return c.json(
      { error: "internal_error", message: "Internal server error" },
      500,
    );
  });

  app.notFound((c) =>
    c.json({ error: "not_found", message: "Route not found" }, 404),
  );

  // Render probe / keep-warm ping: the only route that needs no secret.
  app.get("/health", (c) => c.json({ status: "ok" }));

  app.use("/check", async (c, next) => {
    const provided = c.req.header("x-cert-check-secret");
    if (!provided) {
      return c.json(
        {
          error: "unauthorized",
          message: "Missing x-cert-check-secret header",
        },
        401,
      );
    }
    const providedBytes = Buffer.from(provided, "utf8");
    if (
      providedBytes.length !== secretBytes.length ||
      !timingSafeEqual(providedBytes, secretBytes)
    ) {
      return c.json(
        {
          error: "unauthorized",
          message: "Invalid x-cert-check-secret header",
        },
        401,
      );
    }
    await next();
  });

  app.post("/check", async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json(
        { error: "invalid_request", message: "Body must be valid JSON" },
        400,
      );
    }

    const parsed = checkRequestSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        {
          error: "invalid_request",
          message: "Invalid request body",
          details: parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        },
        400,
      );
    }

    try {
      const result = await withCheckSlot(() => checkCertificate(parsed.data));
      return c.json(result);
    } catch (error) {
      if (error instanceof HostNotAllowedError) {
        return c.json({ error: "blocked_host", message: error.message }, 400);
      }
      throw error; // handled by onError -> JSON 500
    }
  });

  return app;
}

const secret = process.env.CERT_CHECK_SECRET;
if (!secret) {
  // Fail closed: an unset secret must never turn into an open service.
  console.error(
    "[cert-check] CERT_CHECK_SECRET is not set; refusing to start.",
  );
  process.exit(1);
}

const port = Number.parseInt(process.env.PORT ?? "3000", 10);
serve({ fetch: createApp(secret).fetch, port }, (info: AddressInfo) => {
  console.log(`[cert-check] listening on 0.0.0.0:${info.port}`);
});
