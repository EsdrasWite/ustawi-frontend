import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { AppLayout } from "@/components/AppLayout";
import { ProtectedRoute, RequireAccess } from "@/components/ProtectedRoute";
import NotFound from "./features/NotFound";
import { queryClient } from "./services/queryClient";
import Contributions from "./features/contributions/pages/Contributions";
import Dashboard from "./features/dashboard/pages/Dashboard";
import Expenses from "./features/expenses/pages/Expenses";
import Login from "./features/login/pages/Login";
import Ranking from "./features/ranking/pages/Ranking";
import Members from "./features/members/pages/Members";
import Synthesis from "./features/synthesis/pages/Synthesis";
import Settings from "./features/settings/pages/Settings";
import Profile from "./features/profile/pages/Profile";

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="*"
              element={
                <ProtectedRoute>
                  <AppLayout>
                    <Routes>
                      <Route
                        path="/"
                        element={
                          <RequireAccess path="/">
                            <Dashboard />
                          </RequireAccess>
                        }
                      />
                      <Route
                        path="/membres"
                        element={
                          <RequireAccess path="/membres">
                            <Members />
                          </RequireAccess>
                        }
                      />
                      <Route
                        path="/contributions"
                        element={
                          <RequireAccess path="/contributions">
                            <Contributions />
                          </RequireAccess>
                        }
                      />
                      <Route
                        path="/depenses"
                        element={
                          <RequireAccess path="/depenses">
                            <Expenses />
                          </RequireAccess>
                        }
                      />
                      <Route
                        path="/synthese"
                        element={
                          <RequireAccess path="/synthese">
                            <Synthesis />
                          </RequireAccess>
                        }
                      />
                      <Route
                        path="/classement"
                        element={
                          <RequireAccess path="/classement">
                            <Ranking />
                          </RequireAccess>
                        }
                      />
                      <Route path="/profil" element={<Profile />} />
                      <Route
                        path="/parametres"
                        element={
                          <RequireAccess path="/parametres">
                            <Settings />
                          </RequireAccess>
                        }
                      />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </AppLayout>
                </ProtectedRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
