import MainLayout from "./components/layout/MainLayout";
import KopExplorerPage from "./pages/KopExplorerPage";

import "./App.css";

function App() {
  return (
    <div className="kop-app">
      <MainLayout>
        <KopExplorerPage />
      </MainLayout>
    </div>
  );
}

export default App;
