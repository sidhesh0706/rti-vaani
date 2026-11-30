export const fields = [
  'citizen_name', 'phone_number', 'ward', 'submission_type', 'department', 'description', 'legal_citations'
];
const limits = { citizen_name: 160, phone_number: 40, ward: 220, submission_type: 12, department: 240, description: 10000, legal_citations: 600 };
export const maxEvidence = 5 * 1024 * 1024;
const jobId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/iu;

export function phoneNumber(value) {
  const compact = String(value ?? '').replace(/^whatsapp:/iu, '').replace(/[\s()-]/gu, '');
  if (/^[6-9]\d{9}$/u.test(compact)) return '+91' + compact;
  return /^\+[1-9]\d{7,14}$/u.test(compact) ? compact : '';
}

export function submissionData(get) {
  const data = Object.fromEntries(fields.map(key => [key, String(get(key) ?? '').trim()]));
  for (const key of fields) {
    if (data[key].length > limits[key]) throw new InputError('A field exceeds the allowed length.');
  }
  data.phone_number = phoneNumber(data.phone_number);
  if (!data.citizen_name || !data.phone_number || !data.description || !['RTI', 'Grievance'].includes(data.submission_type)) {
    throw new InputError('Enter a citizen name, valid WhatsApp number, submission type and description.');
  }
  data.ward ||= 'Needs verification';
  data.department ||= 'Needs verification';
  const requested = String(get('request_id') ?? '');
  if (jobId.test(requested)) data.request_id = requested.toLowerCase();
  return data;
}

export class InputError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function readBody(request, limit) {
  if (Number(request.headers['content-length']) > limit) throw new InputError('Upload is too large.', 413);
  const chunks = [];
  let length = 0;
  // Do not destroy the request before returning a useful HTTP error.
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) throw new InputError('Upload is too large.', 413);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readForm(request) {
  const contentType = request.headers['content-type'] ?? '';
  if (!contentType.startsWith('multipart/form-data;')) throw new InputError('Upload must use form data.', 415);
  const bytes = await readBody(request, maxEvidence + 64 * 1024);
  try {
    return await new Response(bytes, { headers: { 'Content-Type': contentType } }).formData();
  } catch {
    throw new InputError('The uploaded form could not be read.');
  }
}

export async function readEvidence(file) {
  if (!(file instanceof File) || !file.size) return null;
  if (file.size > maxEvidence) throw new InputError('Evidence must be 5 MB or smaller.', 413);
  const bytes = Buffer.from(await file.arrayBuffer());
  let extension = '';
  if (file.type === 'application/pdf' && bytes.subarray(0, 5).toString() === '%PDF-') extension = '.pdf';
  if (file.type === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) extension = '.png';
  if (file.type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) extension = '.jpg';
  if (!extension) throw new InputError('Evidence must be a valid PNG, JPEG or PDF.', 415);
  return { bytes, extension };
}
