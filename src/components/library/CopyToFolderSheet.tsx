import { CircleCheck, FolderOpen } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatBytes } from '../../i18n/formatBytes';
import { haptics } from '../../shared/infrastructure/haptics';
import { useLibraryStore } from '../../stores/libraryStore';
import { useTransferStore } from '../../stores/transferStore';
import controls from '../ui/Controls.module.css';
import { Sheet } from '../ui/Sheet';
import styles from './Library.module.css';

interface CopyToFolderSheetProps {
  onClose: () => void;
}

/**
 * Copies every comic of the library, as plain CBZ/CBR files, into a folder the user picks
 * (e.g. Documents/MangaReader), so it can be opened from a computer over USB.
 */
export function CopyToFolderSheet({ onClose }: CopyToFolderSheetProps) {
  const { t, i18n } = useTranslation();
  const sheetId = useId();
  const items = useLibraryStore((state) => state.items);
  const copying = useTransferStore((state) => state.copying);
  const transfer = useTransferStore.getState();

  const comics = items
    .toArray()
    .map((item) => item.getComic())
    .filter((comic) => !comic.isArchived());
  const size = comics.reduce((total, comic) => total + comic.getStoredSize(), 0);
  const bytes = (value: number) => formatBytes(value, i18n.language);

  let body;
  if (copying.status === 'running') {
    const percent = copying.total > 0 ? Math.round((copying.done / copying.total) * 100) : 0;
    body = (
      <>
        <div className={styles.transferStatus} role="status">
          <span>{t('copyToFolder.copying', { folder: copying.folder, percent })}</span>
          <span className={styles.importBar} aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </span>
        </div>
        <button type="button" className={styles.secondaryButton} onClick={transfer.cancelCopy}>
          {t('transfer.cancel')}
        </button>
      </>
    );
  } else if (copying.status === 'done') {
    body = (
      <>
        <div className={styles.transferStatus} role="status">
          <strong>
            <CircleCheck size={20} strokeWidth={2} aria-hidden className={styles.hudDone} />{' '}
            {t('copyToFolder.done', { count: copying.result.copied, folder: copying.folder })}
          </strong>
          {copying.result.skipped > 0 && (
            <span className={styles.hudDetail}>
              {t('copyToFolder.skipped', { count: copying.result.skipped })}
            </span>
          )}
        </div>
        <p className={styles.infoHint}>{t('copyToFolder.computerHint')}</p>
      </>
    );
  } else {
    body = (
      <>
        <p className={styles.infoHint}>
          {t('transfer.summary', { count: comics.length, size: bytes(size) })}
        </p>
        {copying.status === 'error' && (
          <p className={styles.formError} role="alert">
            {t('transfer.failed')}: {t(`errors.${copying.code}`)}
          </p>
        )}
        <p className={styles.infoHint}>{t('copyToFolder.explanation')}</p>
        <button
          type="button"
          className={controls.filledButton}
          disabled={comics.length === 0}
          onClick={() => {
            haptics.impact('light');
            void transfer.copyToFolder();
          }}
        >
          <FolderOpen size={20} strokeWidth={2} aria-hidden />
          {t('copyToFolder.start')}
        </button>
      </>
    );
  }

  return (
    <Sheet
      id={sheetId}
      title={t('copyToFolder.title')}
      closeLabel={t('transfer.close')}
      autoOpen
      onClose={() => {
        transfer.resetCopy();
        onClose();
      }}
    >
      <div className={styles.infoForm}>{body}</div>
    </Sheet>
  );
}
