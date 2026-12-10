import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './components/layout/AppLayout';
import HomePage from './pages/HomePage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import LearnSkillsPage from './pages/LearnSkillsPage';
import SkillTestsPage from './pages/SkillTestsPage';
import ProjectsPage from './pages/ProjectsPage';
import PortfolioPage from './pages/PortfolioPage';
import InternshipsPage from './pages/InternshipsPage';
import CompetitionsPage from './pages/CompetitionsPage';
import EarningsPage from './pages/EarningsPage';
import AiAssistantPage from './pages/AiAssistantPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen s2e-mesh-bg flex items-center justify-center text-sm text-slate-300">Loading LEARN TO EARN...</div>;
  return user ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/portfolio/:id" element={<PortfolioPage />} />

          <Route
            path="/"
            element={
              <Protected>
                <AppLayout />
              </Protected>
            }
          >
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="learn" element={<LearnSkillsPage />} />
            <Route path="my-learning" element={<Navigate to="/learn" replace />} />
            <Route path="practical-tasks" element={<Navigate to="/learn" replace />} />
            <Route path="tests" element={<SkillTestsPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="my-applications" element={<Navigate to="/projects" replace />} />
            <Route path="active-projects" element={<Navigate to="/projects" replace />} />
            <Route path="internships" element={<InternshipsPage />} />
            <Route path="competitions" element={<CompetitionsPage />} />
            <Route path="earnings" element={<EarningsPage />} />
            <Route path="ai-assistant" element={<AiAssistantPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="settings" element={<Navigate to="/profile" replace />} />
            <Route path="admin" element={<AdminPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
