import MatsuratClient from "./MatsuratClient";

export const metadata = {
  title: "Al-Ma'tsurat & Tasbih Digital | Expedient",
};

export default async function MatsuratPage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const params = searchParams ? await searchParams : {};
  const initialTab = params?.tab === "tasbih" ? "tasbih" : "matsurat";
  return <MatsuratClient initialTab={initialTab} />;
}
