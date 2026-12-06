// Gera o "PIX Copia e Cola" (BR Code estático, padrão EMV do Banco Central).

const tlv = (id, value) => `${id}${String(value.length).padStart(2, '0')}${value}`;

const ascii = (s, max) =>
  String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .\-@]/g, '').trim().slice(0, max).toUpperCase();

function crc16(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function pixPayload({ key, name, city, amountCents, txid, description }) {
  const account = tlv('00', 'br.gov.bcb.pix') + tlv('01', key.trim()) + (description ? tlv('02', ascii(description, 40)) : '');
  let payload =
    tlv('00', '01') +
    tlv('26', account) +
    tlv('52', '0000') +
    tlv('53', '986') +
    (amountCents ? tlv('54', (amountCents / 100).toFixed(2)) : '') +
    tlv('58', 'BR') +
    tlv('59', ascii(name, 25) || 'RECEBEDOR') +
    tlv('60', ascii(city, 15) || 'BRASIL') +
    tlv('62', tlv('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  payload += '6304';
  return payload + crc16(payload);
}
