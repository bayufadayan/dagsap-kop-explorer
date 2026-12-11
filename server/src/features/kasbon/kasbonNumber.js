export function nextKasbonNumber(year, month, sequences) {
  const occupied = new Set(sequences.map(Number));
  let sequence = 1;
  while (sequence <= 999 && occupied.has(sequence)) sequence++;
  if (sequence > 999) throw new Error('Nomor kasbon periode ini sudah penuh');
  return { sequence, number: `${String(year).slice(-2)}${String(month).padStart(2, '0')}${String(sequence).padStart(3, '0')}` };
}
