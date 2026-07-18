import * as FileSystem from 'expo-file-system';
import { checkAllPresent, downloadMissing } from '../src/utils/audioDownloader';
import { PREDEFINED_MEDITATIONS } from '../src/utils/predefinedMeditations';

const { seedFile, clearFiles } = FileSystem.__testHelpers__;
const AUDIO_DIR = 'file:///doc/meditation-audio/';

function localUri(filename) {
  return `${AUDIO_DIR}${filename}`;
}

beforeEach(() => {
  clearFiles();
  jest.clearAllMocks();
  // Re-apply the default createDownloadResumable mock after clearAllMocks.
  FileSystem.createDownloadResumable.mockImplementation((_url, tmpUri, _opts, progressCb) => ({
    downloadAsync: jest.fn(() => {
      FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
      if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
      return Promise.resolve({ status: 200, uri: tmpUri });
    }),
  }));
});

describe('checkAllPresent', () => {
  test('returns all 12 ids as missing when directory is empty', async () => {
    const { allPresent, missingIds } = await checkAllPresent();
    expect(allPresent).toBe(false);
    expect(missingIds).toHaveLength(PREDEFINED_MEDITATIONS.length);
    expect(missingIds).toEqual(expect.arrayContaining(PREDEFINED_MEDITATIONS.map((m) => m.id)));
  });

  test('returns allPresent=true when all files exist with non-zero size', async () => {
    PREDEFINED_MEDITATIONS.forEach((m) => seedFile(localUri(m.filename), 1024));
    const { allPresent, missingIds } = await checkAllPresent();
    expect(allPresent).toBe(true);
    expect(missingIds).toHaveLength(0);
  });

  test('returns only the missing files in a mixed state', async () => {
    const present = PREDEFINED_MEDITATIONS.slice(0, 8);
    const missing = PREDEFINED_MEDITATIONS.slice(8);
    present.forEach((m) => seedFile(localUri(m.filename), 1024));
    const { allPresent, missingIds } = await checkAllPresent();
    expect(allPresent).toBe(false);
    expect(missingIds).toHaveLength(missing.length);
    expect(missingIds).toEqual(expect.arrayContaining(missing.map((m) => m.id)));
  });

  test('treats a zero-byte file as missing', async () => {
    PREDEFINED_MEDITATIONS.forEach((m) => seedFile(localUri(m.filename), 1024));
    // Override one file to zero bytes
    seedFile(localUri(PREDEFINED_MEDITATIONS[0].filename), 0);
    const { allPresent, missingIds } = await checkAllPresent();
    expect(allPresent).toBe(false);
    expect(missingIds).toContain(PREDEFINED_MEDITATIONS[0].id);
  });
});

describe('downloadMissing', () => {
  test('happy path: writes .tmp then moves to final path', async () => {
    const m = PREDEFINED_MEDITATIONS[0];
    const finalUri = localUri(m.filename);
    const tmpUri = `${finalUri}.tmp`;

    const { succeededIds, failedIds } = await downloadMissing([m.id]);

    expect(succeededIds).toContain(m.id);
    expect(failedIds).toHaveLength(0);

    // moveAsync was called with from=tmp, to=final
    expect(FileSystem.moveAsync).toHaveBeenCalledWith({ from: tmpUri, to: finalUri });
    // Final file should now be seeded in the mock fs
    const info = await FileSystem.getInfoAsync(finalUri);
    expect(info.exists).toBe(true);
  });

  test('cleans up .tmp and reports failure without writing final path on network error', async () => {
    const m = PREDEFINED_MEDITATIONS[1];
    const finalUri = localUri(m.filename);
    const tmpUri = `${finalUri}.tmp`;

    FileSystem.createDownloadResumable.mockImplementationOnce(() => ({
      downloadAsync: jest.fn(() => Promise.reject(new Error('network failure'))),
    }));

    const { succeededIds, failedIds } = await downloadMissing([m.id]);

    expect(failedIds).toContain(m.id);
    expect(succeededIds).not.toContain(m.id);
    // .tmp cleanup was attempted
    expect(FileSystem.deleteAsync).toHaveBeenCalledWith(tmpUri, { idempotent: true });
    // Final file must NOT exist
    const info = await FileSystem.getInfoAsync(finalUri);
    expect(info.exists).toBe(false);
  });

  test('continues downloading remaining files after a single failure', async () => {
    const [m0, m1, m2] = PREDEFINED_MEDITATIONS;

    // Only m1 fails
    FileSystem.createDownloadResumable
      .mockImplementationOnce((_url, tmpUri, _opts, progressCb) => ({
        downloadAsync: jest.fn(() => {
          FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
          if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
          return Promise.resolve({ status: 200 });
        }),
      }))
      .mockImplementationOnce(() => ({
        downloadAsync: jest.fn(() => Promise.reject(new Error('timeout'))),
      }))
      .mockImplementationOnce((_url, tmpUri, _opts, progressCb) => ({
        downloadAsync: jest.fn(() => {
          FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
          if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
          return Promise.resolve({ status: 200 });
        }),
      }));

    const { succeededIds, failedIds } = await downloadMissing([m0.id, m1.id, m2.id]);

    expect(succeededIds).toContain(m0.id);
    expect(succeededIds).toContain(m2.id);
    expect(failedIds).toContain(m1.id);
  });

  test('concurrent in-flight count never exceeds 3', async () => {
    let inflight = 0;
    let maxInflight = 0;

    FileSystem.createDownloadResumable.mockImplementation((_url, tmpUri) => ({
      downloadAsync: jest.fn(async () => {
        inflight++;
        maxInflight = Math.max(maxInflight, inflight);
        // Simulate async work
        await new Promise((r) => setTimeout(r, 0));
        FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
        inflight--;
        return { status: 200 };
      }),
    }));

    await downloadMissing(PREDEFINED_MEDITATIONS.map((m) => m.id));
    expect(maxInflight).toBeLessThanOrEqual(3);
  });

  test('retry re-attempts only the previously failed ids', async () => {
    const [m0, m1] = PREDEFINED_MEDITATIONS;

    // First call: m0 succeeds, m1 fails
    FileSystem.createDownloadResumable
      .mockImplementationOnce((_url, tmpUri, _opts, progressCb) => ({
        downloadAsync: jest.fn(() => {
          FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
          if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
          return Promise.resolve({ status: 200 });
        }),
      }))
      .mockImplementationOnce(() => ({
        downloadAsync: jest.fn(() => Promise.reject(new Error('timeout'))),
      }));

    const first = await downloadMissing([m0.id, m1.id]);
    expect(first.failedIds).toContain(m1.id);

    jest.clearAllMocks();
    FileSystem.createDownloadResumable.mockImplementation((_url, tmpUri, _opts, progressCb) => ({
      downloadAsync: jest.fn(() => {
        FileSystem.__testHelpers__.seedFile(tmpUri, 1024);
        if (progressCb) progressCb({ totalBytesWritten: 1024, totalBytesExpectedToWrite: 1024 });
        return Promise.resolve({ status: 200 });
      }),
    }));

    // Retry only the failed id
    const retry = await downloadMissing(first.failedIds);
    expect(retry.succeededIds).toContain(m1.id);
    expect(FileSystem.createDownloadResumable).toHaveBeenCalledTimes(1);
  });
});
