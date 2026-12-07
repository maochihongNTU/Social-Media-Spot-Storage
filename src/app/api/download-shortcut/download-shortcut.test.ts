import { expect, it, describe } from 'vitest';
import { GET } from './route';

describe('GET /api/download-shortcut Route', () => {
  it('returns valid .shortcut plist attachment with correct content-type headers', async () => {
    const req = new Request('http://192.168.68.105:3000/api/download-shortcut', {
      headers: {
        host: '192.168.68.105:3000',
      },
    });

    const res = await GET(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('application/x-apple-shortcut');
    expect(res.headers.get('Content-Disposition')).toContain('ALBO-Spots.shortcut');

    const text = await res.text();
    expect(text).toContain('WFWorkflowActions');
    expect(text).toContain('http://192.168.68.105:3000/api/quick-ingest');
    expect(text).toContain('is.workflow.actions.downloadurl');
  });
});
