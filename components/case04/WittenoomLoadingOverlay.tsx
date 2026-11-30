import styles from "./WittenoomShell.module.css";
export default function WittenoomLoadingOverlay() {
  return (
    <div className={styles.loading} role="status" aria-live="polite">
      <small>ARCHIVE FIELD CONNECTION · WIT-001</small>
      <h1>Wittenoom</h1>
      <p>Preparing terrain, structures and field equipment</p>
      <div className={styles.loadingLine} />
    </div>
  );
}
