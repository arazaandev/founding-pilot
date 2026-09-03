import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

describe("controlled import secret boundary", () => {
  it("keeps the import client server-only and free of browser credentials", () => {
    const source = readFileSync(
      join(process.cwd(), "lib", "evidence-import", "importer.ts"),
      "utf8",
    );
    expect(source).toContain('import "server-only"');
    expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(source).not.toContain("NEXT_PUBLIC_SUPABASE_URL");
  });
});
