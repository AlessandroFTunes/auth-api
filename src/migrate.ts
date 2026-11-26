import { Database } from "./domain/db/db";

await Database.getInstance().migrate(`${import.meta.dir}/domain/db/drizzle`);
await Database.getInstance().close();
console.log("migrations aplicadas");
