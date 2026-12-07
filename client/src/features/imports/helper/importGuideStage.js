export function getImportGuideStage({ workbook, serverDraft, reviewOpen, importSaved }) {
  if (importSaved) return 'saved';
  if (serverDraft) return reviewOpen ? 'review' : 'draft';
  return workbook ? 'config' : 'file';
}
