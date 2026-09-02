import styles from "./ArchiveShell.module.css";

export default function EnvironmentalOverlay() {
  return (
    <div
      className={styles.atmosphere}
      aria-hidden="true"
    >
      <span className={styles.atmosphereDust} />
      <span className={styles.atmosphereDust} />
      <span className={styles.atmosphereDust} />
      <span className={styles.atmosphereDust} />
      <span className={styles.atmosphereDust} />
      <span className={styles.atmosphereDust} />
    </div>
  );
}