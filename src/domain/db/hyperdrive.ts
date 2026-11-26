import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { ConnectionFactory, type Connection } from "./connection";

// Cloudflare Workers + Hyperdrive (url = env.HYPERDRIVE.connectionString).
// O pool de verdade fica no Hyperdrive. Aqui cada conexão é usada uma vez só e
// descartada (maxUses: 1), porque o Workers não deixa reaproveitar um socket aberto
// em outra requisição. Conectar no Hyperdrive é barato, então isso não pesa.
export class HyperdriveFactory extends ConnectionFactory {
  createConnection(url: string): Connection {
    const pool = new Pool({ connectionString: url, max: 5, maxUses: 1 });
    const db = drizzle({ client: pool });
    return {
      db,
      migrate: (migrationsFolder) => migrate(db, { migrationsFolder }),
      close: () => pool.end(),
    };
  }
}
