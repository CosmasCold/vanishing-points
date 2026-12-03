import type { ExpeditionRecord } from "@/lib/expedition/types";
import type { ArchiveTerminalDefinition } from "@/lib/archive/terminals/archiveTerminals";

/** What a physical terminal hands to its application. */
export interface ArchiveTerminalAppProps {
  terminal: ArchiveTerminalDefinition;
  onExit: () => void;
  /** Close the machine and hand the record to the shared expedition document. */
  onOpenExpeditionRecord: (record: ExpeditionRecord) => void;
}
