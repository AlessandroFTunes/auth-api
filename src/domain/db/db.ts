import type { PgAsyncTransaction, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { ConnectionFactory, type Connection, type Db } from "./connection";
import { NodePgStrategy } from "./strategy/node-pg";

export { ConnectionFactory, type Db };

export class Database {
  private static instance: Database | null = null;
  // singleton -> factory (formato do pool) -> strategy (lib/runtime).
  // Padrão: pool de servidor com a lib pg.
  private static factory: ConnectionFactory = ConnectionFactory.server(new NodePgStrategy());
  private static url: string | undefined;

  private readonly connection: Connection;
  readonly db: Db;

  private constructor(url: string) {
    this.connection = Database.factory.createConnection(url);
    this.db = this.connection.db;
  }

  // Escolhe como o pool é criado (ex.: no entrypoint, antes do primeiro getDb).
  // url é opcional: sem ela, vale DATABASEURL.
  static useFactory(factory: ConnectionFactory, url?: string): void {
    if (Database.instance) {
      throw new Error("Database já foi criado; chame useFactory antes do primeiro uso");
    }
    Database.factory = factory;
    Database.url = url;
  }

  static getInstance(): Database {
    if (!Database.instance) {
      const url = Database.url ?? process.env.DATABASEURL;
      if (!url) throw new Error("DATABASEURL não definida");
      Database.instance = new Database(url);
    }
    return Database.instance;
  }

  async migrate(migrationsFolder: string): Promise<void> {
    await this.connection.migrate(migrationsFolder);
  }

  async close(): Promise<void> {
    await this.connection.close();
    Database.instance = null;
  }
}

export const getDb = () => Database.getInstance().db;

export type Tx = PgAsyncTransaction<PgQueryResultHKT>;

export const createTransaction = <T>(fn: (tx: Tx) => Promise<T>): Promise<T> => {
  return getDb().transaction(fn);
};
