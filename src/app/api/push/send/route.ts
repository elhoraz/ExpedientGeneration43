import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import webpush from "web-push";
import { sendFcmNotification } from "@/lib/fcmServer";

export const dynamic = "force-dynamic";
 
// Konfigurasi Web Push dengan VAPID Keys jika tersedia
if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@expedientgeneration.com",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
  } catch (err) {
    console.warn("[Push] Failed to set VAPID details:", err);
  }
}

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    
    // Authorization check
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Pastikan admin
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (!["admin", "superadmin"].includes(profile?.role || "")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { title, message, url, targetUserId } = await req.json();

    if (!title || !message) {
      return NextResponse.json({ error: "Title and message are required" }, { status: 400 });
    }

    const adminSupabase = createAdminClient();

    // Ambil subscriptions menggunakan service_role untuk bypass RLS per-user
    let query = adminSupabase.from("push_subscriptions").select("*");
    if (targetUserId) {
      query = query.eq("user_id", targetUserId);
    }
    const { data: subscriptions, error } = await query;

    if (error) throw error;

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ message: "No subscriptions found" });
    }

    const payload = JSON.stringify({
      title: title,
      body: message,
      url: url || "/",
    });

    let sentCount = 0;
    const sendPromises = subscriptions.map(async (sub) => {
      // 1. Native Android Firebase Cloud Messaging (FCM)
      if (typeof sub.endpoint === "string" && sub.endpoint.startsWith("fcm:")) {
        const fcmToken = sub.endpoint.slice(4);
        const ok = await sendFcmNotification({
          token: fcmToken,
          title,
          body: message,
          data: {
            url: url || "/beranda",
            type: "broadcast",
          },
          isCall: false,
        });
        if (ok) sentCount++;
        return;
      }

      // 2. Standard Web Push (Chrome / Android PWA / iOS Safari PWA 16.4+)
      const p256dh = sub.p256dh_key || sub.p256dh;
      const auth = sub.auth_key || sub.auth;
      if (!sub.endpoint || !p256dh || !auth) return;

      const pushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          p256dh,
          auth,
        },
      };

      return webpush
        .sendNotification(pushSubscription, payload)
        .then(() => {
          sentCount++;
        })
        .catch(async (e) => {
          if (e.statusCode === 404 || e.statusCode === 410) {
            // Berarti subscription sudah expired/dicabut dari sisi client, hapus dari database
            await adminSupabase.from("push_subscriptions").delete().eq("id", sub.id);
          } else {
            console.error("Failed to send push notification:", e);
          }
        });
    });

    await Promise.allSettled(sendPromises);

    return NextResponse.json({ success: true, count: subscriptions.length, sent: sentCount });

  } catch (err: any) {
    console.error("Push send error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
