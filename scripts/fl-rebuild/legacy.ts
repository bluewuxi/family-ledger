export function rejectLegacyOperation(): void {
  throw new Error("Legacy cloud/data entry points are retired in this lineage. Use the independently verified rebuild procedure with separate operator authorization.");
}
