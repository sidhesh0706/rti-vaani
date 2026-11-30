import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import { randomUUID } from 'node:crypto';
import PDFDocument from 'pdfkit';

const windowsFont = 'C:/Windows/Fonts/Nirmala.ttc';
const linuxFonts = {
  Latin: '/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf',
  Kannada: '/usr/share/fonts/truetype/noto/NotoSansKannada-Regular.ttf',
  Devanagari: '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf'
};

function printParagraph(doc, value) {
  if (existsSync(windowsFont)) {
    doc.font(windowsFont, 'NirmalaUI').text(value);
    return;
  }
  const runs = [];
  const words = value.match(/\S+\s*|\s+/gu) ?? [''];
  for (const word of words) {
    const script = /\p{Script=Kannada}/u.test(word) ? 'Kannada' :
      /\p{Script=Devanagari}/u.test(word) ? 'Devanagari' : 'Latin';
    const current = runs.at(-1);
    if (current?.script === script) current.value += word;
    else runs.push({ script, value: word });
  }
  for (const [index, run] of runs.entries()) {
    const font = linuxFonts[run.script];
    if (run.script !== 'Latin' && !existsSync(font)) throw new Error('Required PDF font is unavailable.');
    doc.font(existsSync(font) ? font : 'Helvetica').text(run.value, { continued: index < runs.length - 1 });
  }
}

export async function pdf_builder(row, directory) {
  const folder = join(directory, 'pdfs');
  await mkdir(folder, { recursive: true });
  const target = join(folder, row.tracking_id + '.pdf');
  if (existsSync(target)) return target;
  const temporary = join(folder, randomUUID() + '.tmp');
  const doc = new PDFDocument({ size: 'A4', margin: 54, info: { Title: row.submission_type + ' Application – ' + row.tracking_id } });
  const output = createWriteStream(temporary, { mode: 0o600 });
  const done = finished(output);
  doc.pipe(output);

  try {
    doc.fillColor('#2945cf').font('Helvetica-Bold').fontSize(10).text('RTI-VAANI  /  MOCK PORTAL');
    doc.moveDown(0.65).fillColor('#18234a').fontSize(22).text(
      row.submission_type === 'RTI' ? 'Right to Information Application' : 'Civic Grievance Application'
    );
    doc.moveDown(0.5).font('Helvetica').fontSize(10).fillColor('#485573')
      .text('Demonstration copy. No submission to a government authority.');
    doc.moveDown();
    for (const [label, value] of [
      ['Mock tracking ID', row.tracking_id], ['Citizen', row.citizen_name],
      ['Contact', row.phone_number], ['Ward or locality', row.ward],
      ['Public authority / department', row.department], ['Legal citations', row.legal_citations || 'None provided'],
      ['Created on', row.created_at.slice(0, 10)], ['30-day follow-up reminder', row.rti_escalation_date],
      ['Evidence', row.evidence_saved ? 'Attachment stored with the mock submission' : 'No attachment']
    ]) {
      doc.fillColor('#18234a').font('Helvetica-Bold').fontSize(10).text(label);
      printParagraph(doc, value);
      doc.moveDown(0.45);
    }
    doc.moveDown().font('Helvetica-Bold').fontSize(12).text('Application details');
    doc.moveDown(0.45).fontSize(11);
    for (const line of row.description.split(/\r?\n/u)) printParagraph(doc, line);
    doc.end();
    await done;
    await rename(temporary, target);
    return target;
  } catch (error) {
    output.destroy();
    doc.destroy();
    await done.catch(() => {});
    await rm(temporary, { force: true });
    throw error;
  }
}
