import type { PgAsyncDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";

// Tipo comum a todos os drivers Postgres do drizzle (node-postgres, bun-sql, ...).
export type Db = PgAsyncDatabase<PgQueryResultHKT>;

// O que o singleton recebe: o drizzle pronto e como desmontar o pool.
export interface Connection {
  db: Db;
  migrate(migrationsFolder: string): Promise<unknown>;
  close(): Promise<void>;
}

// Formato do pool, sem saber de lib nenhuma (tudo em ms; undefined = padrão da lib).
export interface PoolOptions {
  max?: number;
  idleTimeoutMs?: number;
  connectTimeoutMs?: number;
  maxLifetimeMs?: number;
}

// Strategy: sabe falar com uma lib/runtime (pg no Node, Bun.SQL, pg no Workers).
export interface DriverStrategy {
  connect(url: string, pool: PoolOptions): Connection;
}

// Factory: sabe como o pool deve ser e delega a lib para a strategy.
// Cada método é um tipo de pool; a strategy diz com qual lib ele é montado.
export class ConnectionFactory {
  private constructor(
    private readonly strategy: DriverStrategy,
    private readonly pool: PoolOptions,
  ) {}

  // Servidor de longa duração: a app segura e reaproveita as conexões.
  // Sem opções, vale o padrão de cada lib.
  static server(strategy: DriverStrategy, options: PoolOptions = {}): ConnectionFactory {
    return new ConnectionFactory(strategy, options);
  }

  // Hyperdrive (url = env.HYPERDRIVE.connectionString): o pool de verdade fica na
  // Cloudflare, então o nosso é pequeno e conecta rápido.
  static hyperdrive(strategy: DriverStrategy): ConnectionFactory {
    return new ConnectionFactory(strategy, { max: 5, connectTimeoutMs: 5_000 });
  }

  createConnection(url: string): Connection {
    return this.strategy.connect(url, this.pool);
  }
}
