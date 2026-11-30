import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import EventClient from "./EventClient";

export const metadata = {
  title: "Agenda, Tiket & Dinding Doa - Expedient 43",
};

export default async function EventsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/login");
  }

  const params = await searchParams;
  const initialTab: "agenda" | "doa" = params?.tab === "doa" ? "doa" : "agenda";

  let eventsWithStats: any[] = [];
  let prayers: any[] = [];

  try {
    const [{ data: events, error }, { data: rsvps }, { data: prayersData }] = await Promise.all([
      supabase
        .from("events")
        .select(`
          id,
          title,
          description,
          event_date,
          location,
          creator_id,
          profiles!creator_id(nama_panggilan)
        `)
        .order("event_date", { ascending: true }),
      supabase.from("event_rsvps").select("event_id, user_id, status"),
      supabase
        .from("prayers")
        .select("id, prayer_text, status, created_at")
        .order("created_at", { ascending: false }),
    ]);

    if (error) throw error;

    if (events) {
      eventsWithStats = events.map((ev) => {
        const eventRsvps = (rsvps || []).filter((r) => r.event_id === ev.id);
        const myRsvp = eventRsvps.find((r) => r.user_id === user.id)?.status || null;

        const stats = {
          Hadir: eventRsvps.filter((r) => r.status === "Hadir").length,
          Tentatif: eventRsvps.filter((r) => r.status === "Tentatif").length,
          Tidak: eventRsvps.filter((r) => r.status === "Tidak Hadir").length,
        };

        return {
          ...ev,
          creator_name: (ev.profiles as any)?.nama_panggilan || "Unknown",
          stats,
          my_rsvp: myRsvp,
        };
      });
    }

    prayers = prayersData || [];
  } catch (err) {
    console.warn("Events/prayers table notice:", err);
  }

  return (
    <EventClient
      initialEvents={eventsWithStats}
      initialPrayers={prayers}
      initialTab={initialTab}
      userId={user.id}
    />
  );
}
