import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql/postgres";
import { migrate } from "drizzle-orm/bun-sql/postgres/migrator";
import type { Connection, DriverStrategy, PoolOptions } from "../connection";

const seconds = (ms: number | undefined) => (ms === undefined ? undefined : ms / 1000);

// Bun nativo: o pool é o do próprio Bun.SQL (sem a lib pg). Ele trabalha em segundos.
export class BunSqlStrategy implements DriverStrategy {
  connect(url: string, pool: PoolOptions): Connection {
    const client = new SQL({
      url,
      max: pool.max,
      idleTimeout: seconds(pool.idleTimeoutMs),
      connectionTimeout: seconds(pool.connectTimeoutMs),
      maxLifetime: seconds(pool.maxLifetimeMs),
    });
    const db = drizzle({ client });
    return {
      db,
      migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
      close: () => client.close(),
    };
  }
}
