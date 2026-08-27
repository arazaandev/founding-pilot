import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

describe("controlled evidence intake secret boundary", () => {
  it("keeps persistence server-only and exposes no credential name", () => {
    const source = readFileSync(
      join(process.cwd(), "lib", "evidence-intake", "persistence.ts"),
      "utf8",
    );
    expect(source).toContain('import "server-only"');
    expect(source).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
});
