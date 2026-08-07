// @ts-check
import { Wrench } from "lucide-react";
import StatusLayout from "@/layouts/StatusLayout";

export default function MaintenancePage() {
  return (
    <StatusLayout
      actionLabel="Coba lagi"
      code={null}
      description="KOP Explorer sedang menjalani pemeliharaan singkat agar layanan tetap cepat dan andal. Silakan kembali beberapa saat lagi."
      icon={Wrench}
      isLoading={false}
      onAction={() => window.location.reload()}
      showBackAction={false}
      title="Sedang dalam pemeliharaan"
      tone="amber"
    />
  );
}