import type { PgAsyncDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

// Tipo comum a todos os drivers Postgres do drizzle (node-postgres, bun-sql, ...).
export type Db = PgAsyncDatabase<PgQueryResultHKT>;

// O que o singleton recebe da factory: o drizzle pronto e como desmontar o pool.
export interface Connection {
  db: Db;
  migrate(migrationsFolder: string): Promise<unknown>;
  close(): Promise<void>;
}

// Factory Method: cada runtime decide como montar o pool de conexões.
export abstract class ConnectionFactory {
  abstract createConnection(url: string): Connection;
}
