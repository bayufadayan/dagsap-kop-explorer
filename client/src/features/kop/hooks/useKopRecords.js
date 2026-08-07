import { useCallback, useEffect, useState } from "react";

import { getApiErrorMessage } from "../../../lib/api/axiosInstance";
import { getAllKopRecords } from "../api/kopRecordsApi";

function useKopRecords() {
  const [data, setData] = useState([]);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const records = await getAllKopRecords();
      setData(records);
      return records;
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isActive = true;

    getAllKopRecords()
      .then((records) => {
        if (isActive) setData(records);
      })
      .catch((requestError) => {
        if (isActive) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (isActive) setIsLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, []);

  return { data, error, isLoading, refresh };
}

export default useKopRecords;
