import { readFile, readdir, writeFile } from 'node:fs/promises';
import type { DirectoryResult } from 'tmp-promise';
import { dir } from 'tmp-promise';
import upath from 'upath';
import { Fixtures } from '~test/fixtures.ts';
import { fs } from '~test/util.ts';
import { GlobalConfig } from '../../../config/global.ts';
import { extract } from './utils.ts';

const fixturePackagesArchivePath = Fixtures.getPath(`Packages.gz`);

describe('modules/datasource/deb/utils', () => {
  let cacheDir: DirectoryResult | null;
  let extractedPackageFile: string;

  beforeEach(async () => {
    cacheDir = await dir({ unsafeCleanup: true });
    GlobalConfig.set({ cacheDir: cacheDir.path });

    const extractionFolder = await fs.ensureCacheDir('file');
    extractedPackageFile = upath.join(extractionFolder, `package.txt`);
  });

  afterEach(async () => {
    await cacheDir?.cleanup();
    cacheDir = null;
  });

  describe('extract', () => {
    it('should throw error for unsupported compression', async () => {
      await expect(
        extract(fixturePackagesArchivePath, 'xz', extractedPackageFile),
      ).rejects.toThrow('Unsupported compression standard');
    });

    it('should keep the previous file when extraction fails', async () => {
      const archive = await readFile(fixturePackagesArchivePath);
      const truncatedArchive = upath.join(
        upath.dirname(extractedPackageFile),
        'Packages.gz',
      );
      await writeFile(
        truncatedArchive,
        archive.subarray(0, archive.length / 2),
      );
      await writeFile(extractedPackageFile, 'previous');

      await expect(
        extract(truncatedArchive, 'gz', extractedPackageFile),
      ).rejects.toThrow('unexpected end of file');

      await expect(readFile(extractedPackageFile, 'utf8')).resolves.toBe(
        'previous',
      );
      await expect(
        readdir(upath.dirname(extractedPackageFile)),
      ).resolves.toEqual(['Packages.gz', 'package.txt']);
    });
  });
});
