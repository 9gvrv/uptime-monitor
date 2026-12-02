import { SQL } from "drizzle-orm";
import { vi } from "vitest";
import type { Database } from "../src/db/connection.js";
import {
  healthChecks,
  incidents,
  monitors,
} from "../src/modules/monitors/schema.js";
import { users } from "../src/modules/users/schema.js";

/**
 * Tiny in-memory stand-in for the Drizzle client. It honours the two
 * constraints the incident flow relies on: one open incident per monitor and
 * conditional flag updates (alertedAt / recoveryNotifiedAt can only be set
 * once). No real database or email provider is involved.
 */
export type Row = Record<string, any>;

export type FakeState = {
  incidents: Row[];
  healthChecks: Row[];
  monitorUpdates: Row[];
  user: Row | null;
};

export function createFakeState(
  options: { incidents?: Row[]; user?: Row | null } = {},
): FakeState {
  return {
    incidents: options.incidents ?? [],
    healthChecks: [],
    monitorUpdates: [],
    user:
      options.user === undefined
        ? { id: 1, email: "owner@example.com", emailVerifiedAt: new Date() }
        : options.user,
  };
}

export function createFakeDb(state: FakeState): Database {
  let sequence = 0;

  const select = () => ({
    from: (table: unknown) => ({
      where: async () => {
        if (table === incidents) {
          return state.incidents.filter((row) => row.resolvedAt === null);
        }
        if (table === users) return state.user ? [state.user] : [];
        return [];
      },
    }),
  });

  const insert = (table: unknown) => ({
    values: (values: Row) => ({
      returning: async () => {
        // Postgres supplies checkedAt via DEFAULT now() for real inserts.
        const row = {
          id: ++sequence,
          ...(table === healthChecks ? { checkedAt: new Date() } : {}),
          ...values,
        };
        if (table === healthChecks) state.healthChecks.push(row);
        return [row];
      },
      onConflictDoNothing: () => ({
        returning: async () => {
          const alreadyOpen = state.incidents.some(
            (row) =>
              row.monitorId === values.monitorId && row.resolvedAt === null,
          );
          if (alreadyOpen) return [];
          const row = {
            id: ++sequence,
            failureCount: 0,
            resolvedAt: null,
            alertedAt: null,
            recoveryNotifiedAt: null,
            ...values,
          };
          state.incidents.push(row);
          return [row];
        },
      }),
    }),
  });

  const update = (table: unknown) => ({
    set: (values: Row) => ({
      // A thenable so callers can either await the WHERE directly (monitors)
      // or append .returning() (incidents).
      where: () => {
        const apply = async (): Promise<Row[]> => {
          if (table === monitors) {
            state.monitorUpdates.push(values);
            return [];
          }
          if (table !== incidents) return [];

          const row =
            state.incidents.find(
              (candidate) => candidate.resolvedAt === null,
            ) ?? state.incidents.at(-1);
          if (!row) return [];

          // Emulate the conditional WHERE clauses on the flag/resolve updates.
          if (values.alertedAt instanceof Date && row.alertedAt !== null) {
            return [];
          }
          if (values.alertedAt === null && row.alertedAt === null) return [];
          if (
            values.recoveryNotifiedAt instanceof Date &&
            row.recoveryNotifiedAt !== null
          ) {
            return [];
          }
          if (
            values.recoveryNotifiedAt === null &&
            row.recoveryNotifiedAt === null
          ) {
            return [];
          }
          if (values.resolvedAt instanceof Date && row.resolvedAt !== null) {
            return [];
          }

          for (const [key, value] of Object.entries(values)) {
            // failureCount is incremented atomically with sql`... + 1`.
            row[key] =
              value instanceof SQL ? (Number(row[key]) || 0) + 1 : value;
          }
          return [row];
        };
        return {
          returning: apply,
          // Intentional thenable: the runner awaits monitor UPDATEs directly
          // while incident UPDATEs append .returning().
          // biome-ignore lint/suspicious/noThenProperty: intentional thenable mock
          then: (resolve: any, reject: any) => apply().then(resolve, reject),
        };
      },
    }),
  });

  return {
    select: vi.fn(select),
    insert: vi.fn(insert),
    update: vi.fn(update),
  } as unknown as Database;
}
