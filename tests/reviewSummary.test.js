/** @jest-environment node */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';
import { getSummary } from '../.github/scripts/reviewSummary';

jest.unmock('fs');

const result = {
  type: 'result',
  subtype: 'success',
  is_error: false,
  duration_ms: 400000,
  result: 'No bugs found.\n',
  modelUsage: { 'claude-opus': {}, 'claude-haiku': {} },
};

describe('the comment that closes a review', () => {
  it('says what Claude concluded, with which models and for how long', () => {
    expect(getSummary([{ type: 'system' }, result])).toBe(
      '## Claude review\n\nNo bugs found.\n\n---\n_claude-opus, claude-haiku · 7 min_\n'
    );
  });

  it('uses the last conclusion', () => {
    expect(getSummary([{ ...result, result: 'Waiting.' }, result])).toContain('No bugs found.');
  });

  it.each([
    ['Claude never finished', [{ type: 'system' }]],
    ['it ended with an error', [{ ...result, is_error: true }]],
    ['the conclusion is empty', [{ ...result, result: ' ' }]],
    ['there is no conclusion', [{ ...result, result: undefined }]],
  ])('does not exist when %s', (_, messages) => {
    expect(getSummary(messages)).toBeNull();
  });
});

describe('the check itself', () => {
  const script = path.join(__dirname, '../.github/scripts/reviewSummary.js');
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  let dir;
  let file;

  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'review-'));
    file = path.join(dir, 'log.json');
  });

  afterAll(() => fs.rmSync(dir, { recursive: true }));

  it('passes with a review', () => {
    fs.writeFileSync(file, JSON.stringify([result]));
    expect(run(file)).toMatchObject({ status: 0, stdout: expect.stringContaining('No bugs found.') });
  });

  it('fails without one, and says so', () => {
    fs.writeFileSync(file, JSON.stringify([{ ...result, is_error: true }]));
    expect(run(file)).toMatchObject({ status: 1, stderr: expect.stringContaining('Not reviewed') });
    expect(run('').status).toBe(1);
  });
});
