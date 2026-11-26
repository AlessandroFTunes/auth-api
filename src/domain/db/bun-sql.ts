import { SQL } from "bun";
import { drizzle } from "drizzle-orm/bun-sql/postgres";
import { migrate } from "drizzle-orm/bun-sql/postgres/migrator";
import { ConnectionFactory, type Connection } from "./connection";

// Bun nativo: o pool é o do próprio Bun.SQL (sem a lib pg).
export class BunSqlFactory extends ConnectionFactory {
  constructor(private readonly options: Omit<SQL.Options, "url"> = {}) {
    super();
  }

  createConnection(url: string): Connection {
    const client = new SQL({ ...this.options, url });
    const db = drizzle({ client });
    return {
      db,
      migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
      close: () => client.close(),
    };
  }
}
