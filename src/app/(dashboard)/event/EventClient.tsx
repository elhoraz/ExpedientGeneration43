"use client";

import { useState, useEffect, useRef } from "react";
import QRCode from "qrcode";
import { createClient } from "@/lib/supabase/client";
import { useConfirm } from "@/components/layout/AegisConfirm";
import { useLanguage } from "@/lib/i18n/LanguageContext";
import { useDialogEscape } from "@/hooks/useDialogEscape";
import { saveGeneratedImage } from "@/lib/saveMediaFile";
import "./event.css";

interface EventItem {
  id: string;
  title: string;
  description: string;
  event_date: string;
  location: string | null;
  creator_name: string;
  my_rsvp: string | null;
  stats: {
    Hadir: number;
    Tentatif: number;
    Tidak: number;
  };
}

interface PrayerItem {
  id?: string;
  prayer_text: string;
  status: string;
  created_at: string;
}

export default function EventClient({
  initialEvents,
  initialPrayers = [],
  initialTab = "agenda",
  userId,
}: {
  initialEvents: EventItem[];
  initialPrayers?: PrayerItem[];
  initialTab?: "agenda" | "doa";
  userId?: string;
}) {
  const [events, setEvents] = useState<EventItem[]>(initialEvents);
  const [activeTab, setActiveTab] = useState<"agenda" | "doa">(initialTab);
  const [prayers, setPrayers] = useState<PrayerItem[]>(initialPrayers);
  const [newPrayer, setNewPrayer] = useState("");
  const [isSubmittingPrayer, setIsSubmittingPrayer] = useState(false);

  const [selectedPassEvent, setSelectedPassEvent] = useState<EventItem | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [walletStatus, setWalletStatus] = useState<"idle" | "processing" | "saved">("idle");
  const ticketRef = useRef<HTMLDivElement>(null);

  const { t: tLang, locale, dir } = useLanguage();
  const { showAlert } = useConfirm();
  const supabase = createClient();

  const [toastMsg, setToastMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  useDialogEscape(Boolean(selectedPassEvent), () => setSelectedPassEvent(null));

  useEffect(() => {
    document.body.classList.add("page-event");
    return () => {
      document.body.classList.remove("page-event");
    };
  }, []);

  useEffect(() => {
    if (!selectedPassEvent) {
      setQrDataUrl("");
      return;
    }
    const payload = `EXP43-TICKET:${selectedPassEvent.id}|USER:${userId || "member"}|SEAT:VVIP`;
    QRCode.toDataURL(payload, {
      width: 160,
      margin: 1,
      color: { dark: "#18181b", light: "#ffffff" },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [selectedPassEvent, userId]);

  const showToast = (text: string, isError = false) => {
    setToastMsg({ text, isError });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleRsvp = async (eventId: string, status: string) => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(10);
      } catch {
        // Haptic not supported or denied
      }
    }

    const prevEvents = [...events];
    const target = events.find((e) => e.id === eventId);
    if (!target) return;

    const oldStatus = target.my_rsvp;
    if (oldStatus === status) return;

    const updatedEvents = events.map((ev) => {
      if (ev.id !== eventId) return ev;

      const newStats = {
        Hadir: ev.stats?.Hadir || 0,
        Tentatif: ev.stats?.Tentatif || 0,
        Tidak: ev.stats?.Tidak || 0,
      };

      if (oldStatus === "Hadir" && newStats.Hadir > 0) newStats.Hadir -= 1;
      else if (oldStatus === "Tentatif" && newStats.Tentatif > 0) newStats.Tentatif -= 1;
      else if ((oldStatus === "Tidak Hadir" || oldStatus === "Tidak") && newStats.Tidak > 0) newStats.Tidak -= 1;

      if (status === "Hadir") newStats.Hadir += 1;
      else if (status === "Tentatif") newStats.Tentatif += 1;
      else if (status === "Tidak Hadir" || status === "Tidak") newStats.Tidak += 1;

      return {
        ...ev,
        my_rsvp: status,
        stats: newStats,
      };
    });

    setEvents(updatedEvents);
    setSubmittingId(eventId);
    showToast(`${tLang.common.success}: ${status}`);

    try {
      const res = await fetch("/api/events/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ event_id: eventId, status }),
      });

      if (!res.ok) {
        setEvents(prevEvents);
        showToast(tLang.common.error, true);
      }
    } catch {
      setEvents(prevEvents);
      showToast(tLang.common.error, true);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleSavePass = async () => {
    if (walletStatus === "processing" || !ticketRef.current) return;
    setWalletStatus("processing");
    try {
      const { default: html2canvas } = await import("html2canvas");
      const canvas = await html2canvas(ticketRef.current, {
        backgroundColor: null,
        scale: 2,
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL("image/png");
      const method = await saveGeneratedImage({
        dataUrl,
        filename: `Pass_Expedient43_${selectedPassEvent?.id || "event"}.png`,
        title: selectedPassEvent?.title || "Pass Acara Expedient 43",
      });
      if (method === "preview") {
        showToast(
          locale === "ar"
            ? "اضغط مطولاً على التذكرة للحفظ في الصور."
            : locale === "en"
            ? "Press & hold the ticket image or use Share to save to Photos."
            : "Tekan & tahan gambar tiket atau gunakan Share untuk simpan ke Foto."
        );
      }
      setWalletStatus("saved");
      setTimeout(() => setWalletStatus("idle"), 2500);
    } catch (err) {
      console.error("Gagal mengekspor tiket acara:", err);
      setWalletStatus("idle");
    }
  };

  const handlePrayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPrayer.trim() || !userId) return;

    setIsSubmittingPrayer(true);
    const { data, error } = await supabase
      .from("prayers")
      .insert([{ user_id: userId, prayer_text: newPrayer.trim(), status: "Terkirim" }])
      .select("id, prayer_text, status, created_at");

    if (!error && data) {
      setPrayers([data[0], ...prayers]);
      setNewPrayer("");
      await showAlert(tLang.common.success, tLang.multazam.prayer_success);
    } else if (error) {
      await showAlert(tLang.common.error, error.message);
    }
    setIsSubmittingPrayer(false);
  };

  const dateLocale = locale === "ar" ? "ar-SA" : locale === "en" ? "en-US" : "id-ID";

  return (
    <div className="event-wrapper" dir={dir}>
      {toastMsg && (
        <div
          style={{
            position: "fixed",
            top: "88px",
            left: "50%",
            transform: "translateX(-50%)",
            maxWidth: "calc(100vw - 32px)",
            zIndex: 99999,
            background: "var(--bg-card, #0f141e)",
            border: `1px solid ${toastMsg.isError ? "rgba(185,28,28,0.45)" : "rgba(212,175,55,0.4)"}`,
            borderRadius: "16px",
            padding: "12px 24px",
            color: "var(--text-primary, #f2efe9)",
            fontSize: "0.85rem",
            boxShadow: "0 16px 40px rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            animation: "fadeInUp 0.3s ease-out",
          }}
        >
          <i
            className={`fa-solid ${toastMsg.isError ? "fa-circle-exclamation" : "fa-circle-check"}`}
            style={{ color: toastMsg.isError ? "#ff5555" : "var(--gold-main, #d4af37)" }}
          ></i>
          <span>{toastMsg.text}</span>
        </div>
      )}

      <div className="event-header">
        <h1 className="event-title">{tLang.event.title}</h1>
        <div className="event-subtitle">{tLang.event.subtitle}</div>

        <div className="event-tabs-bar" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "agenda"}
            className={`event-tab-btn ${activeTab === "agenda" ? "active" : ""}`}
            onClick={() => setActiveTab("agenda")}
          >
            <i className="fa-solid fa-calendar-days" aria-hidden="true"></i>
            <span>
              {locale === "ar" ? "الفعاليات والتذاكر" : locale === "en" ? "Agenda & Passes" : "Agenda & Tiket"} ({events.length})
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "doa"}
            className={`event-tab-btn ${activeTab === "doa" ? "active" : ""}`}
            onClick={() => setActiveTab("doa")}
          >
            <i className="fa-solid fa-hands-praying" aria-hidden="true"></i>
            <span>
              {tLang.multazam.multazam_wall} ({prayers.length})
            </span>
          </button>
        </div>
      </div>

      {activeTab === "agenda" ? (
        <div style={{ maxWidth: "1000px", margin: "0 auto", width: "100%", paddingBottom: "80px" }}>
          {events.length === 0 ? (
            <div style={{ textAlign: "center", color: "var(--text-secondary)", padding: "50px", fontStyle: "italic", background: "var(--glass-bg)", borderRadius: "16px", border: "1px dashed rgba(212,175,55,0.3)" }}>
              {tLang.event.empty_events}
            </div>
          ) : (
            <div className="event-timeline">
              {events.map((ev, index) => (
                <div key={ev.id} className="event-card" style={{ animationDelay: `${index * 0.12}s` }}>
                  <div className="timeline-dot"></div>

                  <div className="event-date">
                    {new Date(ev.event_date).toLocaleDateString(dateLocale)}
                    <span className="event-time">
                      <i className="fa-regular fa-clock"></i>{" "}
                      {new Date(ev.event_date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>

                  <div className="event-name">{ev.title}</div>
                  <div className="event-desc">{ev.description}</div>

                  <div className="event-meta">
                    <div className="meta-item">
                      <i className="fa-solid fa-location-dot"></i>{" "}
                      {ev.location || (locale === "ar" ? "الموقع يُحدد لاحقاً" : locale === "en" ? "Location TBD" : "Lokasi belum ditentukan")}
                    </div>
                    <div className="meta-item">
                      <i className="fa-solid fa-user-pen"></i>{" "}
                      {locale === "ar" ? "بواسطة" : locale === "en" ? "Scheduled by" : "Dijadwalkan oleh"} {ev.creator_name}
                    </div>
                  </div>

                  <div className="event-footer">
                    <div className="rsvp-stats">
                      <div className="stat-badge stat-hadir">
                        <i className="fa-solid fa-check"></i> {ev.stats.Hadir} {tLang.event.rsvp_yes}
                      </div>
                      <div className="stat-badge stat-tentatif">
                        <i className="fa-solid fa-question"></i> {ev.stats.Tentatif} {tLang.event.rsvp_maybe}
                      </div>
                      <div className="stat-badge stat-absen">
                        <i className="fa-solid fa-xmark"></i> {ev.stats.Tidak} {tLang.event.rsvp_no}
                      </div>
                    </div>

                    <div className="rsvp-actions">
                      <span className="rsvp-label">
                        {locale === "ar" ? "تأكيد الحضور:" : locale === "en" ? "Your RSVP:" : "Konfirmasi Anda:"}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRsvp(ev.id, "Hadir")}
                        disabled={submittingId === ev.id}
                        className={`btn-rsvp ${ev.my_rsvp === "Hadir" ? "active" : ""}`}
                      >
                        {tLang.event.rsvp_yes}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRsvp(ev.id, "Tentatif")}
                        disabled={submittingId === ev.id}
                        className={`btn-rsvp ${ev.my_rsvp === "Tentatif" ? "active" : ""}`}
                      >
                        {tLang.event.rsvp_maybe}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRsvp(ev.id, "Tidak Hadir")}
                        disabled={submittingId === ev.id}
                        className={`btn-rsvp ${ev.my_rsvp === "Tidak Hadir" ? "active" : ""}`}
                      >
                        {tLang.event.rsvp_no}
                      </button>

                      {ev.my_rsvp === "Hadir" && (
                        <button
                          type="button"
                          className="btn-pass-qr"
                          onClick={() => {
                            setWalletStatus("idle");
                            setSelectedPassEvent(ev);
                          }}
                        >
                          <i className="fa-solid fa-ticket" aria-hidden="true"></i>
                          <span>{locale === "ar" ? "بطاقة الحضور" : locale === "en" ? "View Pass" : "Lihat Tiket"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="prayer-wall-section">
          <div className="prayer-wall-form-card">
            <h2 className="prayer-wall-heading">{tLang.multazam.pray_header}</h2>
            <form className="prayer-wall-form" onSubmit={handlePrayerSubmit}>
              <label htmlFor="eventPrayerInput" className="sr-only">
                {tLang.multazam.pray_header}
              </label>
              <textarea
                id="eventPrayerInput"
                value={newPrayer}
                onChange={(e) => setNewPrayer(e.target.value)}
                rows={4}
                placeholder={tLang.multazam.pray_placeholder}
                required
                disabled={isSubmittingPrayer}
              />
              <button
                type="submit"
                className="btn-submit-prayer"
                disabled={isSubmittingPrayer || !newPrayer.trim()}
              >
                {isSubmittingPrayer ? tLang.multazam.pray_sending : tLang.multazam.pray_submit}
              </button>
            </form>
          </div>

          <div className="prayer-wall-list">
            <h2 className="prayer-wall-heading">{tLang.multazam.hope_wall}</h2>
            {prayers.length > 0 ? (
              <div className="prayer-wall-grid">
                {prayers.map((p, idx) => (
                  <div key={p.id || idx} className="prayer-wall-card">
                    <div className="prayer-wall-date">
                      {new Date(p.created_at).toLocaleDateString(dateLocale, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                    <p className="prayer-wall-text">&ldquo;{p.prayer_text}&rdquo;</p>
                    <div className="prayer-wall-status">
                      <i className="fa-solid fa-check-double" aria-hidden="true"></i> {p.status}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="prayer-wall-empty">{tLang.multazam.empty_prayers}</div>
            )}
          </div>
        </div>
      )}

      {/* Event Digital Pass Modal */}
      {selectedPassEvent && (
        <div
          className="event-pass-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={selectedPassEvent.title}
          onClick={() => setSelectedPassEvent(null)}
        >
          <div className="event-pass-modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="event-pass-close"
              onClick={() => setSelectedPassEvent(null)}
              aria-label={tLang.common.close}
            >
              <i className="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>

            <div className="vip-ticket" ref={ticketRef}>
              <div className="ticket-top">
                <div className="ticket-badge">VVIP PASS</div>
                <div className="cutout cutout-left"></div>
                <div className="cutout cutout-right"></div>
              </div>
              <div className="ticket-body">
                <div>
                  <h2 className="ticket-event-title">{selectedPassEvent.title}</h2>
                  <p className="ticket-event-desc">{selectedPassEvent.description}</p>
                  <div className="ticket-details">
                    <div className="detail-item">
                      <span className="detail-label">{tLang.multazam.ticket_date}</span>
                      <span className="detail-value">
                        {new Date(selectedPassEvent.event_date).toLocaleDateString(dateLocale, {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">{tLang.multazam.ticket_time}</span>
                      <span className="detail-value">
                        {new Date(selectedPassEvent.event_date).toLocaleTimeString(dateLocale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">{tLang.multazam.ticket_location}</span>
                      <span className="detail-value">{selectedPassEvent.location || "-"}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">{tLang.multazam.ticket_dresscode}</span>
                      <span className="detail-value">Formal / Sesuai Tema</span>
                    </div>
                  </div>
                </div>

                <div className="qr-section">
                  <div className="qr-code">
                    {qrDataUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={qrDataUrl} alt={`QR ${selectedPassEvent.title}`} width={70} height={70} style={{ display: "block", borderRadius: "4px" }} />
                    ) : (
                      <i className="fa-solid fa-qrcode" aria-hidden="true" style={{ fontSize: "2.2rem", color: "#18181b" }}></i>
                    )}
                  </div>
                  <div className="seat-info">
                    <span className="detail-label">{tLang.multazam.ticket_vip_table}</span>
                    <div className="seat-number">VVIP</div>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              className={`btn-wallet ${walletStatus === "saved" ? "is-saved" : ""}`}
              onClick={handleSavePass}
              disabled={walletStatus === "processing"}
            >
              {walletStatus === "processing" ? (
                <>
                  <i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> {tLang.multazam.wallet_processing}
                </>
              ) : walletStatus === "saved" ? (
                <>
                  <i className="fa-solid fa-check" aria-hidden="true"></i> {tLang.multazam.wallet_saved}
                </>
              ) : (
                <>
                  <i className="fa-solid fa-download" aria-hidden="true"></i>{" "}
                  {locale === "ar" ? "تحميل البطاقة (PNG)" : locale === "en" ? "Download Pass (PNG)" : "Unduh Tiket (PNG)"}
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
