import { describe, expect, it } from "vitest";
import { isTestDatabaseIsolated } from "./database-safety";

describe("test database isolation", () => {
  it("recognizes the same Supabase project through direct and pooled URLs", () => {
    const applicationUrls = [
      "postgresql://postgres.stockflow123:secret@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true",
      "postgresql://postgres:secret@db.stockflow123.supabase.co:5432/postgres",
    ];

    expect(
      isTestDatabaseIsolated(
        "postgresql://postgres.stockflow123:secret@aws-0-us-east-1.pooler.supabase.com:5432/postgres",
        applicationUrls,
      ),
    ).toBe(false);
  });

  it("allows an explicitly isolated schema in the same project", () => {
    expect(
      isTestDatabaseIsolated(
        "postgresql://postgres.stockflow123:secret@db.stockflow123.supabase.co:5432/postgres?schema=stockflow_test",
        ["postgresql://postgres:secret@db.stockflow123.supabase.co:5432/postgres"],
      ),
    ).toBe(true);
  });

  it("treats omitted PostgreSQL ports as the default port", () => {
    expect(
      isTestDatabaseIsolated(
        "postgresql://test:test@localhost/stockflow",
        ["postgresql://app:secret@localhost:5432/stockflow"],
      ),
    ).toBe(false);
  });
});
