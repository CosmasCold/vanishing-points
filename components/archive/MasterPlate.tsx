import styles from "./ArchiveShell.module.css";

export default function MasterPlate() {
  return (
    <div className={styles.masterPlate} aria-hidden="true">
      <img
        className={styles.masterPlateImage}
        src="/images/archive-room-master.png"
        alt=""
        draggable={false}
      />
    </div>
  );
}