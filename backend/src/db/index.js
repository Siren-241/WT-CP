import pg from "pg";
const { Pool } = pg;

let pool;

const connectDB = async () => {
  try {
    const rawConnectionString = process.env.DATABASE_URL;
    if (!rawConnectionString) {
      throw new Error("DATABASE_URL is not defined in environment variables");
    }

    // Supabase session pooler (:5432) is capped at 15 clients and drops/fails under nodemon/concurrent tabs.
    // Use transaction pooler (:6543) cleanly for pooled queries and short transactions.
    const connectionString = rawConnectionString.includes("pooler.supabase.com:5432/")
      ? rawConnectionString.replace("pooler.supabase.com:5432/", "pooler.supabase.com:6543/")
      : rawConnectionString;

    pool = new Pool({
      connectionString,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    });

    pool.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL client:", err);
    });

    let lastError;
    let res;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      try {
        const client = await pool.connect();
        res = await client.query("SELECT current_database(), current_user, now() as current_time");
        client.release();
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        const msg = String(err?.message || "");
        if (attempt < 3 && (msg.includes("EMAXCONNSESSION") || msg.includes("ECONNRESET"))) {
          await new Promise((r) => setTimeout(r, 800 * attempt));
          continue;
        }
        throw err;
      }
    }
    if (lastError) {
      throw lastError;
    }

    console.log(`\n☘️  PostgreSQL Connected successfully!`);
    console.log(`   Database : ${res.rows[0].current_database}`);
    console.log(`   User     : ${res.rows[0].current_user}`);
    console.log(`   Time     : ${res.rows[0].current_time}\n`);

    return pool;
  } catch (error) {
    console.error("❌ PostgreSQL Connection Failed:", error);
    process.exit(1);
  }
};

const TRANSIENT_NET_ERRORS = new Set(["ECONNRESET", "ECONNREFUSED", "EPIPE", "ETIMEDOUT", "57P01"]);

function isTransientDbSocketError(error) {
  const code = error?.code ? String(error.code) : "";
  const msg = error?.message ? String(error.message) : "";
  return (
    TRANSIENT_NET_ERRORS.has(code) ||
    msg.includes("ECONNRESET") ||
    msg.includes("Connection terminated")
  );
}

export const query = async (text, params) => {
  if (!pool) {
    throw new Error("Database pool has not been initialized. Call connectDB() first.");
  }
  const start = Date.now();
  let res;
  try {
    res = await pool.query(text, params);
  } catch (error) {
    if (!isTransientDbSocketError(error)) {
      throw error;
    }
    // Retry once on dropped idle socket (e.g., Supabase session pooler closing SSL stream)
    res = await pool.query(text, params);
  }
  const duration = Date.now() - start;
  if (process.env.NODE_ENV === "development") {
    console.log("executed query", { text, duration, rows: res.rowCount });
  }
  return res;
};

export const getClient = async () => {
  if (!pool) {
    throw new Error("Database pool has not been initialized. Call connectDB() first.");
  }
  return await pool.connect();
};

export default connectDB;
