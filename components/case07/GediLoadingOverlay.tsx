import styles from "./GediShell.module.css";
export default function GediLoadingOverlay() {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <small>ARCHIVE FIELD CONNECTION · GED-007</small>
      <h1>Gedi</h1>
      <p>Preparing terrain, walls and field equipment</p>
      <div className={styles.loadingLine} />
    </div>
  );
}
