import dns from "node:dns";
import { MongoClient, type Db } from "mongodb";

/** One connection is kept for the life of the server instance, so serverless calls reuse it. */
const g = globalThis as unknown as { _itivasMongo?: Promise<MongoClient> };

export const dbConfigured = () => !!process.env.MONGODB_URI;

export async function getDb(): Promise<Db> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  if (!g._itivasMongo) {
    // MONGODB_DNS (comma separated, e.g. 8.8.8.8,1.1.1.1) forces those DNS servers for the address lookup
    const custom = process.env.MONGODB_DNS?.split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    if (custom?.length) dns.setServers(custom);
    const connect = () =>
      new MongoClient(uri, {
        maxPoolSize: 5,
        serverSelectionTimeoutMS: 8000,
      }).connect();
    g._itivasMongo = connect()
      .catch((e: unknown) => {
        // Some networks refuse the lookup that mongodb+srv:// addresses need. Try once more through public DNS.
        const err = e as { syscall?: string; code?: string };
        if (err.syscall === "querySrv" && !custom?.length) {
          dns.setServers(["8.8.8.8", "1.1.1.1"]);
          return connect();
        }
        throw e;
      })
      .catch((e) => {
        g._itivasMongo = undefined; // try again on the next call instead of caching the failure
        throw e;
      });
  }
  return (await g._itivasMongo).db(process.env.MONGODB_DB || "itivas");
}

/** Closes the shared connection (used by tests so the process can end). */
export async function closeDb() {
  const c = g._itivasMongo;
  g._itivasMongo = undefined;
  if (c) await (await c).close();
}
