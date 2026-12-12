import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MatchesProvider } from "@/state/MatchesContext";
import Home from "./pages/Home";
import NewMatch from "./pages/NewMatch";
import UploadLists from "./pages/UploadLists";
import SwimmerList from "./pages/SwimmerList";
import Predict from "./pages/Predict";
import MatchMenu from "./pages/MatchMenu";
import UploadResults from "./pages/UploadResults";
import Standings from "./pages/Standings";
import Edit from "./pages/Edit";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

// HashRouter: de Android-terugknop werkt dan automatisch via de browsergeschiedenis van de WebView.
const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <MatchesProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/new" element={<NewMatch />} />
            <Route path="/m/:id" element={<MatchMenu />} />
            <Route path="/m/:id/upload" element={<UploadLists />} />
            <Route path="/m/:id/swimmers" element={<SwimmerList />} />
            <Route path="/m/:id/predict" element={<Predict />} />
            <Route path="/m/:id/results" element={<UploadResults />} />
            <Route path="/m/:id/standings" element={<Standings />} />
            <Route path="/m/:id/edit" element={<Edit />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </HashRouter>
      </MatchesProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
