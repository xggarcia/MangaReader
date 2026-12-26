import type { ComicFileRepository } from '../domain/ComicFileRepository';
import type { ComicRepository } from '../domain/ComicRepository';
import type { DeviceFileRepository } from '../domain/DeviceFileRepository';
import type { ExportProgress } from './libraryExport';

interface CopyComicsToFolderProps {
  comicRepository: ComicRepository;
  comicFileRepository: ComicFileRepository;
  deviceFileRepository: DeviceFileRepository;
}

export interface CopyToFolderResult {
  copied: number;
  /** Comics whose copy was already in the folder (same name and size). */
  skipped: number;
}

/**
 * Copies the comic files of the library, as plain CBZ/CBR files with a sub-folder per series,
 * into a folder the user picked, so they can be reached from a computer. Copies already there
 * are skipped, so running it again only adds what is new. Comics kept only as a reading
 * record have no file and are left out.
 */
export function copyComicsToFolder({
  comicRepository,
  comicFileRepository,
  deviceFileRepository,
}: CopyComicsToFolderProps) {
  return async (
    folderUri: string,
    options: { comicIds?: readonly string[]; signal?: AbortSignal } = {},
    onProgress?: (progress: ExportProgress) => void,
  ): Promise<CopyToFolderResult> => {
    const wanted = options.comicIds ? new Set(options.comicIds) : null;
    const [library, existing] = await Promise.all([
      comicRepository.findAll(),
      deviceFileRepository.listFolder(folderUri),
    ]);
    const existingSizes = new Map(
      existing.map((file) => [`${file.getFolder()}/${file.getName()}`, file.getSize()]),
    );
    const comics = library.filter(
      (comic) => !comic.isArchived() && (!wanted || wanted.has(comic.getId())),
    );

    const pending = [];
    let skipped = 0;
    for (const comic of comics) {
      const file = await comicFileRepository.get(comic.getId());
      if (!file) continue;
      const target = comic.getCopyTarget();
      if (existingSizes.get(`${target.folder}/${target.name}`) === file.size) skipped++;
      else pending.push({ target, file });
    }

    const total = pending.reduce((sum, { file }) => sum + file.size, 0);
    let done = 0;
    onProgress?.({ done, total });
    for (const { target, file } of pending) {
      options.signal?.throwIfAborted();
      await deviceFileRepository.writeToFolder(folderUri, target, file, (bytes) => {
        options.signal?.throwIfAborted();
        done += bytes;
        onProgress?.({ done, total });
      });
    }
    return { copied: pending.length, skipped };
  };
}
