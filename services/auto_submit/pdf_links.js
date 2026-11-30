import { createHmac, timingSafeEqual } from 'node:crypto';

function signature(id, expires, secret) {
  return createHmac('sha256', secret).update(id + ':' + expires).digest('base64url');
}

export function pdfLink(id, secret) {
  const expires = Math.floor(Date.now() / 1000) + 86400;
  return '/generated-pdfs/' + id + '.pdf?expires=' + expires + '&signature=' + signature(id, expires, secret);
}

export function hasPdfAccess(id, search, secret) {
  const expires = search.get('expires') || '';
  const supplied = search.get('signature') || '';
  if (!/^\d{1,12}$/u.test(expires) || Number(expires) < Date.now() / 1000 ||
      !/^[A-Za-z0-9_-]{43}$/u.test(supplied)) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(signature(id, expires, secret)));
}
