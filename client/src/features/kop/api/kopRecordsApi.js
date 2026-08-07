import { axiosInstance, unwrapApiResponse } from "@/lib/api/axiosInstance";

const toNumber = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const mapKopRecord = (record) => ({
  id: record.id,
  date: record.tanggal,
  pic: record.pic,
  department: record.departement,
  accountNumber: record.noAkun,
  accountName: record.namaAkun,
  description: record.keterangan,
  referenceNumber: record.referenceNo || "",
  debit: toNumber(record.debet),
  credit: toNumber(record.kredit),
  balance: toNumber(record.saldo),
  period: record.periode,
});

const getKopRecordsPage = async (page = 1, limit = 100) => {
  return unwrapApiResponse(
    await axiosInstance.get("/kop-records", {
      params: { page, limit },
    }),
  );
};

export const getAllKopRecords = async () => {
  const firstPage = await getKopRecordsPage();
  const records = [...firstPage.records];

  for (let page = 2; page <= firstPage.pagination.totalPages; page += 1) {
    const nextPage = await getKopRecordsPage(page);
    records.push(...nextPage.records);
  }

  return records.map(mapKopRecord);
};
