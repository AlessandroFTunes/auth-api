import { Pool, type PoolConfig } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { ConnectionFactory, type Connection } from "./connection";

// Servidor de longa duração (Node ou Bun) com o pool do node-postgres.
export class PgPoolFactory extends ConnectionFactory {
  constructor(private readonly config: Omit<PoolConfig, "connectionString"> = {}) {
    super();
  }

  createConnection(url: string): Connection {
    const pool = new Pool({ ...this.config, connectionString: url });
    const db = drizzle({ client: pool });
    return {
      db,
      migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
      close: () => pool.end(),
    };
  }
}
