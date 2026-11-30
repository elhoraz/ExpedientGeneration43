import { redirect } from "next/navigation";

export const metadata = {
  title: "Tasbih Digital | Expedient",
};

export default function TasbihPage() {
  redirect("/matsurat?tab=tasbih");
}
