import { redirect } from "next/navigation";

export const metadata = {
  title: "Dinding Doa & Pas Acara - Expedient",
};

export default async function MultazamPage() {
  redirect("/event?tab=doa");
}
