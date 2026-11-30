import type { Metadata } from "next";
import PanduanClient from "./PanduanClient";

export const metadata: Metadata = {
  title: "Pusat Panduan & Bantuan Alumni",
  description: "Panduan lengkap penggunaan fitur, fungsi tombol, instalasi aplikasi, dan tutorial portal Expedient Generation.",
};

export default async function PanduanPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const initialTab = params?.tab === "install" || params?.tab === "download" ? "install" : "panduan";
  return <PanduanClient initialTab={initialTab} />;
}
