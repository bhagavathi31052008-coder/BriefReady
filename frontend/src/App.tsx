import { BrowserRouter, Routes, Route } from "react-router-dom";
import IntakePage from "./pages/IntakePage";
import BriefPage from "./pages/BriefPage";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<IntakePage />} />
        <Route path="/brief/result" element={<BriefPage />} />
        <Route path="/brief/:id" element={<BriefPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
