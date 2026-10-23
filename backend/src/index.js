import dotenv from "dotenv";
import connectDB from "./db/index.js";
import { app } from "./app.js";

// Load environment variables
dotenv.config({
  path: "./.env",
});

const PORT = process.env.PORT || 8000;

connectDB()
  .then(() => {
    app.on("error", (error) => {
      console.error("Express App Error:", error);
      throw error;
    });

    app.listen(PORT, () => {
      console.log(`⚙️  Server is listening on http://localhost:${PORT}`);
      console.log(`🚀 API Endpoints mounted at http://localhost:${PORT}/api/v1\n`);
    });
  })
  .catch((err) => {
    console.error("❌ PostgreSQL connection failed! Server startup aborted.", err);
    process.exit(1);
  });
