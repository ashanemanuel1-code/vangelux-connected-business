/** Contact cards (.vcf) — open on a phone to save the contact(s) in one tap. */
export type VContact = { name: string; phone: string; org?: string; email?: string; url?: string };

const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

export function vcard(contacts: VContact[]) {
  return contacts.map((c) => [
    'BEGIN:VCARD', 'VERSION:3.0', `FN:${esc(c.name)}`, `N:${esc(c.name)};;;;`,
    c.org ? `ORG:${esc(c.org)}` : '', `TEL;TYPE=CELL:+${c.phone.replace(/\D/g, '')}`,
    c.email ? `EMAIL:${c.email}` : '', c.url ? `URL:${c.url}` : '', 'END:VCARD',
  ].filter(Boolean).join('\r\n')).join('\r\n');
}

export function downloadVcard(contacts: VContact[], filename: string) {
  const blob = new Blob([vcard(contacts)], { type: 'text/vcard;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
