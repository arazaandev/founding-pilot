import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

function read(relativePath: string) {
  return readFileSync(join(process.cwd(), relativePath), "utf8");
}

describe("opportunity workspace secret boundary", () => {
  it("keeps the Supabase service role behind server-only modules", () => {
    expect(read("lib/supabase/server.ts")).toContain('import "server-only"');
    expect(read("lib/opportunity-review/supabase-repository.ts")).toContain(
      'import "server-only"',
    );
    expect(read("lib/opportunity-review/server.ts")).toContain('import "server-only"');
  });

  it("does not reference the service-role credential from the client review component", () => {
    const clientSource = read("components/opportunity-review-form.tsx");
    expect(clientSource).toContain('"use client"');
    expect(clientSource).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(clientSource).not.toContain("getSupabaseAdmin");
  });
});
