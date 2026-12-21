import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LayoutRoot } from "./layouts/LayoutRoot";
import { useLayout } from "./hooks/useLayout";
import { ThemeProvider } from "./theme/ColorModeContext";
import { UserProvider } from "./context/UserContext";
import { ModeProvider, useMode } from "./modes/ModeContext";
import { LandingPage } from "./pages/LandingPage";
import { debugLogger } from "./utils/debugLogger";
import { isFramed } from "./context/EmbeddedContext";
import { loadAnalytics } from "./service/analytics";
import { installWoodGrain } from "./theme/wood";

debugLogger.init();
installWoodGrain();
loadAnalytics(isFramed());

const root = ReactDOM.createRoot(
    document.getElementById("root") as HTMLElement
);

/**
 * App component that renders the appropriate layout.
 * Uses the useLayout hook for layout selection.
 */
const App: React.FC = () => {
    const layoutSelector = useLayout;
    const { mode } = useMode();
    // Each mode is its own game: a new mode starts a new controller, with its own board and history
    return <LayoutRoot key={mode} layoutSelector={layoutSelector} />;
};

// In dev, Vite serves under /client/ base; in production, served at /
const basename = import.meta.env.DEV
    ? import.meta.env.BASE_URL.replace(/\/$/, "")
    : "/";

root.render(
    <React.StrictMode>
        <UserProvider>
            <ModeProvider>
                <ThemeProvider>
                    <BrowserRouter basename={basename}>
                        <Routes>
                            <Route path="/" element={<App />} />
                            <Route path="/poster" element={<LandingPage />} />
                        </Routes>
                    </BrowserRouter>
                </ThemeProvider>
            </ModeProvider>
        </UserProvider>
    </React.StrictMode>
);
