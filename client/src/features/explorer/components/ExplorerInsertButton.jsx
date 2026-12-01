import './ExplorerInsertButton.css';

import { Plus } from 'lucide-react';

import { formatDate } from '../helper/explorerFormat';

export default function ExplorerInsertButton({ gap, date, onInsert }) {
  return (
    <button type="button" className="explorer-insert-button" aria-label={`Sisip transaksi setelah ${formatDate(date)}`} onClick={() => onInsert(gap)}>
      <Plus size={14} aria-hidden="true" />
    </button>
  );
}
