import pg from "pg";
const { Pool } = pg;

let pool;

const isRetryableConnectionError = (error) => {
  const retryableCodes = new Set([
    "ECONNRESET",
    "ECONNREFUSED",
    "ETIMEDOUT",
    "EHOSTUNREACH",
    "ENETUNREACH",
    "EAI_AGAIN",
  ]);
  const errorCode = error?.code || error?.cause?.code;
  const errorMessage = `${error?.message || ""} ${error?.cause?.message || ""}`.toLowerCase();

  return (
    retryableCodes.has(errorCode) ||
    errorMessage.includes("connection terminated due to connection timeout") ||
    errorMessage.includes("connection terminated unexpectedly")
  );
};

const connectDB = async () => {
  try {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not defined in environment variables");
    }

    pool = new Pool({
      connectionString,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 30000,
    });

    pool.on("error", (err) => {
      console.error("Unexpected error on idle PostgreSQL client:", err);
    });

    let res;
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      let client;
      try {
        client = await pool.connect();
        res = await client.query("SELECT current_database(), current_user, now() as current_time");
        client.release();
        break;
      } catch (error) {
        client?.release(true);
        if (!isRetryableConnectionError(error) || attempt === 3) {
          throw error;
        }
        console.warn(`PostgreSQL connection attempt ${attempt} failed; retrying in 2 seconds.`);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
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

export const query = async (text, params) => {
  if (!pool) {
    throw new Error("Database pool has not been initialized. Call connectDB() first.");
  }
  const start = Date.now();
  const res = await pool.query(text, params);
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
