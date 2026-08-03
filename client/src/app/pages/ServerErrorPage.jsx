import { ServerCrash } from "lucide-react";

import StatusPage from "../../layouts/StatusLayout";

function ServerErrorPage() {
  return (
    <StatusPage
      actionLabel="Coba lagi"
      code="500"
      description="Terjadi kendala saat server memproses permintaan Anda. Data Anda tetap aman—silakan coba kembali."
      eyebrow="Gangguan server"
      icon={ServerCrash}
      onAction={() => window.location.reload()}
      showBackAction
      title="Ada sesuatu yang tidak beres"
      tone="red"
    />
  );
}

export default ServerErrorPage;
