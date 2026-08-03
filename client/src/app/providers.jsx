import PropTypes from "prop-types";
import { AllCommunityModule } from "ag-grid-community";
import { AgGridProvider } from "ag-grid-react";
import { ErrorBoundary } from "react-error-boundary";
import { BrowserRouter } from "react-router-dom";

import ServerErrorPage from "./pages/ServerErrorPage";

const modules = [AllCommunityModule];

export default function AppProviders({ children }) {
  return (
    <BrowserRouter>
      <ErrorBoundary
        FallbackComponent={ServerErrorPage}
        onReset={() => window.location.reload()}
      >
        <AgGridProvider modules={modules}>{children}</AgGridProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

AppProviders.propTypes = {
  children: PropTypes.node.isRequired,
};
