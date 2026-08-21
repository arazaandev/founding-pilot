import Link from "next/link";
import { redirect } from "next/navigation";

import { isAdmin } from "@/lib/admin-auth";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export default async function Admin() {
  if (!(await isAdmin())) redirect("/admin/login");
  const db = getSupabaseAdmin();
  const result = db
    ? await db
        .from("pilot_applications")
        .select(
          "application_status,discovery_call_booked,sample_delivered,pilot_accepted,pilot_paid,paid_pilot_readiness,weekly_feedback_availability",
        )
    : ({ data: [] } as { data: Array<Record<string, unknown>> });
  const data = result.data ?? [];
  const count = (predicate: (item: Record<string, unknown>) => boolean) =>
    data.filter(predicate).length;
  const metrics = [
    ["Applications", data.length],
    ["Awaiting review", count((item) => item.application_status === "new")],
    ["Rp4m ready", count((item) => item.paid_pilot_readiness === "Yes")],
    ["Weekly feedback ready", count((item) => item.weekly_feedback_availability === "Yes")],
    ["Configuration calls", count((item) => Boolean(item.discovery_call_booked))],
    ["Calibrations delivered", count((item) => Boolean(item.sample_delivered))],
    ["Paid pilots", count((item) => Boolean(item.pilot_accepted))],
    ["Payments received", count((item) => Boolean(item.pilot_paid))],
  ];

  return (
    <main>
      <section>
        <div className="container">
          <div className="eyebrow">Manual qualification dashboard</div>
          <h1 style={{ fontSize: 52 }}>Calibration funnel</h1>
          <div className="grid3">
            {metrics.map(([label, value]) => (
              <div className="card" key={label}>
                <div className="metric">{value}</div>
                <b>{label}</b>
              </div>
            ))}
          </div>
          <div className="actions">
            <Link className="button" href="/admin/applications">
              Review applications
            </Link>
            <Link className="button secondary" href="/admin/opportunities">
              Review opportunities
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
