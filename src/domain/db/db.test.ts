import { describe, test, expect, beforeAll, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { temBanco, prepararBanco, novoProjeto, novoEmail, limparTestes } from "../../test/helpers";
import { Database, ConnectionFactory, createTransaction, getDb } from "./db";
import type { DriverStrategy } from "./connection";
import { NodePgStrategy } from "./strategy/node-pg";
import { BunSqlStrategy } from "./strategy/bun-sql";
import { WorkerStrategy } from "./strategy/worker";
import { users } from "../user/user.sql";

test("o factory define o pool e a strategy recebe ele", () => {
  const recebidos: unknown[] = [];
  const espia: DriverStrategy = {
    connect: (url, pool) => {
      recebidos.push({ url, pool });
      return {} as ReturnType<DriverStrategy["connect"]>;
    },
  };
  ConnectionFactory.hyperdrive(espia).createConnection("postgres://x");
  ConnectionFactory.server(espia, { max: 20 }).createConnection("postgres://y");
  expect(recebidos).toEqual([
    { url: "postgres://x", pool: { max: 5, connectTimeoutMs: 5_000 } },
    { url: "postgres://y", pool: { max: 20 } },
  ]);
});

test("sem DATABASEURL, getDb falha com mensagem clara", async () => {
  const dir = `${import.meta.dir}/../../..`;
  const proc = Bun.spawn(
    ["bun", "-e", "import { getDb } from './src/domain/db/db'; getDb();"],
    { cwd: dir, env: { PATH: process.env.PATH }, stderr: "pipe", stdout: "pipe" },
  );
  const stderr = await new Response(proc.stderr).text();
  expect(await proc.exited).not.toBe(0);
  expect(stderr).toContain("DATABASEURL não definida");
});

describe.skipIf(!temBanco)("com banco", () => {
  beforeAll(prepararBanco);
  afterAll(limparTestes);

  test("Database é singleton e getDb reaproveita a instância", () => {
    expect(Database.getInstance()).toBe(Database.getInstance());
    expect(getDb()).toBe(Database.getInstance().db);
  });

  test("useFactory recusa trocar o pool com o singleton já criado", () => {
    Database.getInstance();
    expect(() => Database.useFactory(ConnectionFactory.server(new BunSqlStrategy()))).toThrow("já foi criado");
  });

  // o singleton precisa se comportar igual com qualquer factory + strategy
  const factories: [string, () => ConnectionFactory][] = [
    ["servidor + pg", () => ConnectionFactory.server(new NodePgStrategy(), { max: 4, idleTimeoutMs: 1_000 })],
    ["servidor + Bun.SQL", () => ConnectionFactory.server(new BunSqlStrategy(), { max: 4, idleTimeoutMs: 1_000 })],
    // a strategy do Workers é só pg com maxUses: 1, então dá para testar fora do Workers
    ["hyperdrive + worker", () => ConnectionFactory.hyperdrive(new WorkerStrategy())],
  ];

  describe.each(factories)("%s", (_, criar) => {
    beforeAll(async () => {
      await Database.getInstance().close();
      Database.useFactory(criar());
    });
    afterAll(async () => {
      await Database.getInstance().close();
      Database.useFactory(ConnectionFactory.server(new NodePgStrategy()));
    });

    test("a conexão responde", async () => {
      const r = await getDb().select({ email: users.email }).from(users).limit(1);
      expect(Array.isArray(r)).toBe(true);
    });

    test("createTransaction confirma quando a função termina bem", async () => {
      const project = novoProjeto();
      const email = novoEmail();
      await createTransaction((tx) => tx.insert(users).values({ email, passwordHash: "x", project }));
      const achados = await getDb().select().from(users).where(eq(users.project, project));
      expect(achados).toHaveLength(1);
    });

    test("createTransaction desfaz tudo quando a função lança", async () => {
      const project = novoProjeto();
      await expect(
        createTransaction(async (tx) => {
          await tx.insert(users).values({ email: novoEmail(), passwordHash: "x", project });
          throw new Error("falhou no meio");
        }),
      ).rejects.toThrow("falhou no meio");
      const achados = await getDb().select().from(users).where(eq(users.project, project));
      expect(achados).toHaveLength(0);
    });
  });
});
