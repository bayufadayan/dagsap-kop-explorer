// @ts-check
import { ServerCrash } from "lucide-react";
import StatusLayout from "../../layouts/StatusLayout";

export default function ServerErrorPage() {
  return (
    <StatusLayout
      actionLabel="Coba lagi"
      code="500"
      description="Terjadi kendala saat server memproses permintaan Anda. Data Anda tetap aman—silakan coba kembali."
      icon={ServerCrash}
      isLoading={false}
      onAction={() => window.location.reload()}
      showBackAction={true}
      title="Server Error"
      tone="red"
    />
  );
}
