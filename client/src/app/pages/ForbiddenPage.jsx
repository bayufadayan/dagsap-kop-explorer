// @ts-check
import { ShieldX } from "lucide-react";
import StatusLayout from "@/layouts/StatusLayout";

export default function ForbiddenPage() {
  return (
    <StatusLayout
      actionLabel="Ke beranda"
      code="403"
      description="Akun Anda tidak memiliki izin untuk membuka halaman ini. Hubungi administrator jika Anda merasa seharusnya memiliki akses."
      icon={ShieldX}
      isLoading={false}
      onAction={null}
      showBackAction
      title="Akses ditolak"
      tone="red"
    />
  );
}