import AppProviders from "./app/providers";
import AppRoutes from "./app/routes";
import "./App.css";

function App() {
  return (
    <AppProviders>
      <div className="kop-app">
        <AppRoutes />
      </div>
    </AppProviders>
  );
}

export default App;
