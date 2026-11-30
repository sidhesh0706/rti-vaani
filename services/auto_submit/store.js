import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export const trackingPattern = /^(GRV|RTI)-\d{4}-[A-F0-9]{8}$/u;

export function createStore(directory) {
  const manifest = join(directory, 'submissions.json');
  let queue = Promise.resolve();

  async function all() {
    try {
      return JSON.parse(await readFile(manifest, 'utf8'));
    } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }

  function mutate(operation) {
    const task = queue.then(async () => {
      const rows = await all();
      const value = await operation(rows);
      await mkdir(directory, { recursive: true });
      const temporary = join(directory, randomUUID() + '.json.tmp');
      await writeFile(temporary, JSON.stringify(rows, null, 2), { mode: 0o600 });
      await rename(temporary, manifest);
      return value;
    });
    queue = task.catch(() => {});
    return task;
  }

  return {
    directory,
    async get(id) { return (await all()).find(row => row.tracking_id === id); },
    async byJob(job) { return (await all()).find(row => row.request_id === job); },
    async byPhone(phone, id) {
      return (await all()).find(row => row.phone_number === phone && (!id || row.tracking_id === id));
    },
    create(values, evidence) {
      return mutate(async rows => {
        const prior = values.request_id && rows.find(row => row.request_id === values.request_id);
        if (prior) return prior;
        const created = new Date();
        const followUp = new Date(created);
        followUp.setUTCDate(followUp.getUTCDate() + 30);
        const prefix = values.submission_type === 'RTI' ? 'RTI' : 'GRV';
        let id;
        do {
          id = prefix + '-' + created.getUTCFullYear() + '-' + randomBytes(4).toString('hex').toUpperCase();
        } while (rows.some(row => row.tracking_id === id));
        let evidenceSaved = false;
        if (evidence) {
          const target = join(directory, 'evidence');
          await mkdir(target, { recursive: true });
          await writeFile(join(target, id + evidence.extension), evidence.bytes, { mode: 0o600 });
          evidenceSaved = true;
        }
        const row = {
          ...values, tracking_id: id, status: 'Submitted',
          created_at: created.toISOString(), rti_escalation_date: followUp.toISOString().slice(0, 10),
          evidence_saved: evidenceSaved, whatsapp: null
        };
        rows.unshift(row);
        return row;
      });
    },
    delivery(id, result) {
      return mutate(rows => {
        const row = rows.find(item => item.tracking_id === id);
        if (row) row.whatsapp = result;
        return row;
      });
    }
  };
}
