import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import SyndicateClient from "./SyndicateClient";

export const metadata = {
  title: "Bisnis, Karir & Mentoring - Expedient 43",
};

type TarbiyahSubTab = "mentor" | "tender" | "materi" | "my_requests" | "inbox";

export default async function SyndicatePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return redirect("/login");
  }

  const resolvedParams = searchParams ? await searchParams : {};
  const rawTab = resolvedParams?.tab || "";
  const subTabMap: Record<string, TarbiyahSubTab> = {
    mentoring: "mentor",
    mentor: "mentor",
    tender: "tender",
    materi: "materi",
    my_requests: "my_requests",
    inbox: "inbox",
  };
  const initialTab = rawTab in subTabMap ? "mentoring" : "directory";
  const initialSubTab: TarbiyahSubTab = subTabMap[rawTab] || "mentor";

  const [
    { data: viewerProfile },
    { data: portofolio, error },
    { data: mentorsDb },
    { data: sentRequestsRaw },
    { data: materiList },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, nama_panggilan, nama_lengkap, role, foto_profil")
      .eq("id", user.id)
      .single(),
    supabase
      .from("syndicate")
      .select(`
        id,
        nama_bisnis,
        kategori,
        tagline,
        deskripsi,
        logo_bisnis,
        banner_url,
        link_url,
        kota,
        alamat,
        promo_alumni,
        jam_operasional,
        maps_url,
        theme,
        marketplace_links,
        produk_layanan,
        user_id,
        profiles!user_id (
          nama_panggilan,
          nama_lengkap,
          foto_profil,
          no_whatsapp
        )
      `)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("id, nama_panggilan, nama_lengkap, foto_profil, motivasi_hidup, role, cita_cita, alamat_lengkap")
      .neq("id", user.id)
      .limit(20),
    supabase
      .from("tarbiyah_requests")
      .select("id, user_id, target_id, type, status, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("tarbiyah_materi")
      .select("id, title, description, event_date, status, created_at")
      .order("event_date", { ascending: false })
      .limit(50),
  ]);

  if (error) {
    console.error("Error fetching syndicate:", error);
  }

  const viewerName = viewerProfile?.nama_panggilan || viewerProfile?.nama_lengkap || "Rekan Alumni";
  const currentUser = {
    id: user.id,
    name: viewerName,
    role: viewerProfile?.role || "member",
    avatar: viewerProfile?.foto_profil,
  };

  const mentorsRaw = (mentorsDb || []).map((m: any) => ({
    ...m,
    pekerjaan: m.cita_cita || "Alumni Expedient",
    alamat_sekarang: m.alamat_lengkap || "",
  }));

  const tendersRaw = (portofolio || []).slice(0, 20).map((item: any) => ({
    id: item.id,
    nama_bisnis: item.nama_bisnis,
    kategori: item.kategori,
    deskripsi: item.deskripsi,
    logo_url: item.logo_bisnis || "",
    user_id: item.user_id,
    kontak: item.link_url || "",
  }));

  const mySyndicateIds = tendersRaw.filter((t) => t.user_id === user.id).map((t) => t.id);

  let incomingRequestsQuery = supabase
    .from("tarbiyah_requests")
    .select("id, user_id, target_id, type, status, created_at")
    .order("created_at", { ascending: false })
    .limit(50);

  if (mySyndicateIds.length > 0) {
    incomingRequestsQuery = incomingRequestsQuery.or(
      `target_id.eq.${user.id},target_id.in.(${mySyndicateIds.join(",")})`
    );
  } else {
    incomingRequestsQuery = incomingRequestsQuery.eq("target_id", user.id);
  }

  const { data: incomingRequestsRaw } = await incomingRequestsQuery;

  const allUserIdsToFetch = new Set<string>();
  sentRequestsRaw?.forEach((r: any) => {
    if (r.type === "Mentor") allUserIdsToFetch.add(r.target_id);
  });
  incomingRequestsRaw?.forEach((r: any) => {
    allUserIdsToFetch.add(r.user_id);
  });
  tendersRaw.forEach((t) => {
    if (t.user_id) allUserIdsToFetch.add(t.user_id);
  });

  const profileMap = new Map<string, any>();
  if (allUserIdsToFetch.size > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, nama_panggilan, nama_lengkap, foto_profil, role, cita_cita")
      .in("id", Array.from(allUserIdsToFetch));
    profiles?.forEach((p: any) =>
      profileMap.set(p.id, {
        ...p,
        pekerjaan: p.cita_cita || "Alumni Expedient",
      })
    );
  }

  const syndicateMap = new Map<string, any>();
  tendersRaw.forEach((t) => syndicateMap.set(t.id, t));

  const sentRequests = (sentRequestsRaw || []).map((r: any) => {
    let targetName = "Target Tidak Diketahui";
    let targetSubtitle = "";
    let targetAvatar = "";

    if (r.type === "Mentor") {
      const p = profileMap.get(r.target_id);
      targetName = p?.nama_panggilan || p?.nama_lengkap || "Mentor";
      targetSubtitle = p?.pekerjaan || "Mentor Profesional";
      targetAvatar = p?.foto_profil;
    } else if (r.type === "Tender") {
      const s = syndicateMap.get(r.target_id);
      targetName = s?.nama_bisnis || "Tender Bisnis";
      targetSubtitle = s?.kategori || "Kemitraan Usaha Alumni";
      targetAvatar = s?.logo_url;
    }

    return {
      ...r,
      target_name: targetName,
      target_subtitle: targetSubtitle,
      target_avatar: targetAvatar,
    };
  });

  const incomingRequests = (incomingRequestsRaw || []).map((r: any) => {
    const requester = profileMap.get(r.user_id);
    let targetName = "Permohonan untuk Anda";
    if (r.type === "Tender") {
      const s = syndicateMap.get(r.target_id);
      targetName = s?.nama_bisnis || "Bisnis Anda";
    }

    return {
      ...r,
      requester_name: requester?.nama_panggilan || requester?.nama_lengkap || "Kolega",
      requester_role: requester?.role || "member",
      requester_avatar: requester?.foto_profil,
      target_name: targetName,
    };
  });

  return (
    <SyndicateClient
      initialPortofolio={portofolio || []}
      userId={user.id}
      viewerName={viewerName}
      initialTab={initialTab}
      initialSubTab={initialSubTab}
      currentUser={currentUser}
      mentors={mentorsRaw}
      tenders={tendersRaw}
      sentRequests={sentRequests}
      incomingRequests={incomingRequests}
      initialMateri={materiList || []}
    />
  );
}
