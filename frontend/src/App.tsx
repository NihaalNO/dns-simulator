import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { LookupPage } from "./pages/LookupPage";
import { VisualizerPage } from "./pages/VisualizerPage";
import { CachePage } from "./pages/CachePage";
import { RecordExplorerPage } from "./pages/RecordExplorerPage";
import { FailureSimulatorPage } from "./pages/FailureSimulatorPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { SettingsPage } from "./pages/SettingsPage";

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="lookup" element={<LookupPage />} />
          <Route path="visualizer" element={<VisualizerPage />} />
          <Route path="cache" element={<CachePage />} />
          <Route path="records" element={<RecordExplorerPage />} />
          <Route path="failures" element={<FailureSimulatorPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
