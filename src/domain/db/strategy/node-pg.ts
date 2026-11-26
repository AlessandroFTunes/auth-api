import { Pool, type PoolConfig } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Connection, DriverStrategy, PoolOptions } from "../connection";

// PoolOptions -> config do pg
export function toPgConfig(url: string, pool: PoolOptions): PoolConfig {
  return {
    connectionString: url,
    max: pool.max,
    idleTimeoutMillis: pool.idleTimeoutMs,
    connectionTimeoutMillis: pool.connectTimeoutMs,
    maxLifetimeSeconds: pool.maxLifetimeMs === undefined ? undefined : pool.maxLifetimeMs / 1000,
  };
}

export function pgConnection(config: PoolConfig): Connection {
  const client = new Pool(config);
  const db = drizzle({ client });
  return {
    db,
    migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
    close: () => client.end(),
  };
}

// Node (ou Bun usando a lib pg): processo de longa duração.
export class NodePgStrategy implements DriverStrategy {
  connect(url: string, pool: PoolOptions): Connection {
    return pgConnection(toPgConfig(url, pool));
  }
}
