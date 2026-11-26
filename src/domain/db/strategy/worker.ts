import type { Connection, DriverStrategy, PoolOptions } from "../connection";
import { pgConnection, toPgConfig } from "./node-pg";

// Cloudflare Workers (com nodejs_compat): mesma lib pg, mas o Workers não deixa
// reaproveitar um socket aberto em outra requisição. Então toda conexão é usada uma
// vez só e descartada (maxUses: 1), seja qual for o pool que o factory pediu.
export class WorkerStrategy implements DriverStrategy {
  connect(url: string, pool: PoolOptions): Connection {
    return pgConnection({ ...toPgConfig(url, pool), maxUses: 1 });
  }
}
