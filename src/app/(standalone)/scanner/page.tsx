import { redirect } from "next/navigation";

export const metadata = {
  title: "Pemindai QR Alumni - Expedient 43",
};

export default function ScannerPage() {
  redirect("/sovereign?scan=1");
}
