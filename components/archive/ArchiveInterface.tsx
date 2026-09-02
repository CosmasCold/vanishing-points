"use client";

import {
  Archive,
  BookOpen,
  Search,
} from "lucide-react";

import styles from "./ArchiveShell.module.css";

type ArchiveInterfaceProps = {
  onOpenArchive?: () => void;
};

export default function ArchiveInterface({
  onOpenArchive,
}: ArchiveInterfaceProps) {
  return (
    <div className={styles.interface}>
      <header className={styles.interfaceHeader}>
        <div className={styles.identity}>
          <div className={styles.identityMark}>
            <Archive
              size={14}
              strokeWidth={1.15}
            />
          </div>

          <div className={styles.identityCopy}>
            <span className={styles.identityEyebrow}>
              THE ARCHIVE
            </span>

            <span className={styles.identityLocation}>
              Carrel 7-B
            </span>
          </div>
        </div>

        <div className={styles.interfaceStatus}>
          <span className={styles.statusIndicator} />
          <span>ARCHIVE ACCESS</span>
        </div>
      </header>

      <nav
        className={styles.interfaceNavigation}
        aria-label="Archive navigation"
      >
        <button
          type="button"
          className={`${styles.navigationItem} ${styles.navigationItemActive}`}
          onClick={onOpenArchive}
        >
          <Archive
            size={14}
            strokeWidth={1.15}
          />

          <span>Working Desk</span>
        </button>

        <button
          type="button"
          className={styles.navigationItem}
        >
          <Search
            size={14}
            strokeWidth={1.15}
          />

          <span>Find Record</span>
        </button>

        <button
          type="button"
          className={styles.navigationItem}
        >
          <BookOpen
            size={14}
            strokeWidth={1.15}
          />

          <span>Reference</span>
        </button>
      </nav>

      <div className={styles.interfaceFooter}>
        <span>THE ARCHIVE</span>

        <span className={styles.footerStatus}>
          ENVIRONMENT READY
        </span>
      </div>
    </div>
  );
}