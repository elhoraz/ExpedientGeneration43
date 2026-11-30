import { redirect } from "next/navigation";

export const metadata = {
  title: "Jejaring Karir & Mentoring - Expedient",
};

export default async function TarbiyahNexusPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const allowedTabs = new Set(["mentor", "tender", "materi", "my_requests", "inbox"]);
  const nextTab = params?.tab && allowedTabs.has(params.tab) ? params.tab : "mentoring";
  redirect(`/syndicate?tab=${nextTab}`);
}
