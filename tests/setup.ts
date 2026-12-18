import "dotenv/config";
import { isTestDatabaseIsolated } from "./database-safety";

if (process.env.TEST_DATABASE_URL) {
  try {
    const applicationUrls = [process.env.DATABASE_URL, process.env.DIRECT_URL]
      .filter((value): value is string => Boolean(value));
    if (!isTestDatabaseIsolated(process.env.TEST_DATABASE_URL, applicationUrls)) {
      process.env.STOCKFLOW_TEST_DATABASE_SAFE = "false";
      console.warn(
        "TEST_DATABASE_URL matches the application database/schema; PostgreSQL integration tests are disabled to protect application data.",
      );
    } else {
      process.env.STOCKFLOW_TEST_DATABASE_SAFE = "true";
      process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
      process.env.DIRECT_URL = process.env.TEST_DATABASE_URL;
    }
  } catch {
    process.env.STOCKFLOW_TEST_DATABASE_SAFE = "false";
    console.warn("TEST_DATABASE_URL is invalid; PostgreSQL integration tests are disabled.");
  }
}
