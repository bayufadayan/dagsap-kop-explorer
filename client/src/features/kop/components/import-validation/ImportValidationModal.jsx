import { useState } from "react";

import useImportValidationFlow, {
  IMPORT_FLOW_STATES,
} from "../../hooks/useImportValidationFlow";
import ModalShell from "./components/ModalShell";
import ClassificationContent from "./views/ClassificationContent";
import FinalPreviewContent from "./views/FinalPreviewContent";
import InvalidDataContent from "./views/InvalidDataContent";
import LoadingContent from "./views/LoadingContent";
import ManualSelectionContent from "./views/ManualSelectionContent";
import PreviewContent from "./views/PreviewContent";
import TableErrorContent from "./views/TableErrorContent";
import "./ImportValidationModal.css";

function ImportValidationModal({ file, onChooseFile, onClose, onComplete }) {
  const flow = useImportValidationFlow(file);
  const [isChangingFile, setIsChangingFile] = useState(false);
  const isBusy = flow.isBusy || isChangingFile;
  const isWide = flow.state === IMPORT_FLOW_STATES.MANUAL_SELECTION;

  const handleClose = () => {
    void flow.cancel();
    onClose();
  };

  const handleChooseFile = async () => {
    if (isBusy) {
      return;
    }

    setIsChangingFile(true);

    try {
      await flow.cancel();
      await onChooseFile();
    } catch {
      setIsChangingFile(false);
    }
  };

  const handleCommit = async () => {
    try {
      await flow.commit();
      await onComplete();
    } catch {
      // Pesan kegagalan ditampilkan oleh hook.
    }
  };

  let content;

  switch (flow.state) {
    case IMPORT_FLOW_STATES.LOADING:
      content = <LoadingContent />;
      break;
    case IMPORT_FLOW_STATES.TABLE_ERROR:
      content = (
        <TableErrorContent
          fileName={file.name}
          isBusy={isBusy}
          onCancel={handleClose}
          onChangeFile={handleChooseFile}
          onManualSelection={flow.goToManualSelection}
          session={flow.session}
        />
      );
      break;
    case IMPORT_FLOW_STATES.MANUAL_SELECTION:
      content = (
        <ManualSelectionContent
          fileName={file.name}
          isBusy={isBusy}
          onCancel={handleClose}
          onChangeFile={handleChooseFile}
          onUseStructure={flow.updateStructure}
          session={flow.session}
        />
      );
      break;
    case IMPORT_FLOW_STATES.INVALID_DATA:
      content = (
        <InvalidDataContent
          isBusy={isBusy}
          onCancel={handleClose}
          onChangeFile={handleChooseFile}
          onRemove={flow.removeRow}
          onRemoveAll={flow.removeAllInvalidRows}
          onSave={flow.updateRow}
          rows={flow.unresolvedProblems}
        />
      );
      break;
    case IMPORT_FLOW_STATES.CLASSIFICATION:
      content = (
        <ClassificationContent
          isBusy={isBusy}
          onCancel={handleClose}
          onChangeFile={handleChooseFile}
          onFinal={flow.goToFinalPreview}
          onResolve={flow.resolveRow}
          rows={flow.rows}
          summary={flow.summary}
        />
      );
      break;
    case IMPORT_FLOW_STATES.FINAL_PREVIEW:
      content = (
        <FinalPreviewContent
          fileName={file.name}
          isBusy={isBusy}
          onBack={flow.goBackToClassification}
          onChangeFile={handleChooseFile}
          onImport={handleCommit}
          rows={flow.rows}
          session={flow.session}
          summary={flow.summary}
        />
      );
      break;
    default:
      content = (
        <PreviewContent
          fileName={file.name}
          isBusy={isBusy}
          onChangeFile={handleChooseFile}
          onContinue={flow.validateData}
          rows={flow.rows}
          session={flow.session}
        />
      );
  }

  return (
    <ModalShell
      error={flow.error}
      isBusy={isBusy}
      onClose={handleClose}
      onRetry={flow.session ? null : flow.beginUpload}
      wide={isWide}
    >
      {content}
    </ModalShell>
  );
}

export default ImportValidationModal;
