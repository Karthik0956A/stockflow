import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/transfer.service", () => ({
  createTransfer: vi.fn(),
  listTransfers: vi.fn(),
}));

import { GET } from "@/app/api/transfers/route";
import { listTransfers } from "@/server/transfer.service";

describe("GET /api/transfers", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns rows and pagination metadata inside the data envelope", async () => {
    const result = {
      rows: [],
      meta: { page: 1, limit: 20, total: 0, pages: 0 },
    };
    vi.mocked(listTransfers).mockResolvedValue(result);

    const response = await GET(new Request("http://localhost/api/transfers?page=1&limit=20"));

    expect(await response.json()).toEqual({ data: result });
  });
});
