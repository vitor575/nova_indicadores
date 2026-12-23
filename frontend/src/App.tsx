import React from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useResults } from './context/ResultsContext';
import { AppShell } from './components/AppShell';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { IndicatorsPage } from './pages/IndicatorsPage';
import { DepartmentPage } from './pages/DepartmentPage';
import { ServicePulsePage } from './pages/ServicePulsePage';
import { ReportsPage } from './pages/ReportsPage';
import { RankingPage } from './pages/RankingPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { AcademyPage } from './pages/AcademyPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { IntegrationsPage } from './pages/IntegrationsPage';

const Guard: React.FC<{ perm: string; children: React.ReactNode }> = ({ perm, children }) => {
  const { canAccess } = useResults();
  if (!canAccess(perm)) {
    return (
      <Box sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" sx={{ mb: 1 }}>Acesso restrito</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          Seu perfil não possui permissão para acessar esta área ({perm}).
        </Typography>
      </Box>
    );
  }
  return <>{children}</>;
};

export const App: React.FC = () => {
  const { user, loading } = useResults();

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', bgcolor: '#F3F6FA' }}>
        <Box sx={{ textAlign: 'center' }}>
          <CircularProgress />
          <Typography sx={{ mt: 2, fontSize: 13, color: 'text.secondary', fontWeight: 600 }}>
            Carregando NOVA RESULTS...
          </Typography>
        </Box>
      </Box>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Guard perm="Dashboard"><DashboardPage /></Guard>} />
        <Route path="/indicadores" element={<Guard perm="Indicadores"><IndicatorsPage /></Guard>} />
        <Route path="/departamento/:deptName" element={<DepartmentPage />} />
        <Route path="/departamento/:deptName/:stageName" element={<DepartmentPage />} />
        <Route path="/service-pulse" element={<Guard perm="ServicePulse"><ServicePulsePage /></Guard>} />
        <Route path="/relatorios" element={<Guard perm="Relatorios"><ReportsPage /></Guard>} />
        <Route path="/ranking" element={<Guard perm="Ranking"><RankingPage /></Guard>} />
        <Route path="/documentos" element={<Guard perm="Documentos"><DocumentsPage /></Guard>} />
        <Route path="/academia" element={<Guard perm="Academia"><AcademyPage /></Guard>} />
        <Route path="/equipe" element={<Guard perm="Equipe"><UsersPage /></Guard>} />
        <Route path="/configuracoes" element={<Guard perm="Configuracoes"><SettingsPage /></Guard>} />
        <Route path="/integracoes" element={<Guard perm="Integracoes"><IntegrationsPage /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
};
