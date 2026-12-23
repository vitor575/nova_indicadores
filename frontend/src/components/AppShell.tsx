import React, { useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Chip,
  Collapse,
  Drawer,
  IconButton,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import SyncAltRoundedIcon from '@mui/icons-material/SyncAltRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import BusinessCenterRoundedIcon from '@mui/icons-material/BusinessCenterRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { useResults } from '../context/ResultsContext';
import { WelcomeModal } from './WelcomeModal';

const SIDEBAR_WIDTH = 264;

const PAGE_TITLES: Record<string, { title: string; crumb: string }> = {
  '/': { title: 'Dashboard executivo', crumb: 'VISÃO GERAL' },
  '/indicadores': { title: 'Central de indicadores', crumb: 'INDICADORES' },
  '/service-pulse': { title: 'Service Pulse', crumb: 'PERFORMANCE ATENDIMENTO' },
  '/relatorios': { title: 'Relatórios gerenciais', crumb: 'RELATÓRIOS' },
  '/ranking': { title: 'Ranking', crumb: 'RANKING' },
  '/documentos': { title: 'Documento Operacional', crumb: 'DOCUMENTOS' },
  '/academia': { title: 'Nova Academia', crumb: 'NOVA ACADEMIA' },
  '/equipe': { title: 'Usuários e permissões', crumb: 'EQUIPE' },
  '/configuracoes': { title: 'Configurações', crumb: 'CONFIGURAÇÕES' },
  '/integracoes': { title: 'Integrações', crumb: 'INTEGRAÇÕES' },
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, data, syncing, syncIleva, logout, canAccess } = useResults();
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [sinistroOpen, setSinistroOpen] = useState(location.pathname.startsWith('/departamento/Sinistro'));
  const [academyOpen, setAcademyOpen] = useState(location.pathname.startsWith('/academia'));

  const departments = data?.departments || [];

  const go = (path: string) => {
    navigate(path);
    if (isMobile) setMobileOpen(false);
  };

  let headerMeta = PAGE_TITLES[location.pathname];
  if (!headerMeta && location.pathname.startsWith('/departamento/')) {
    const parts = location.pathname.replace('/departamento/', '').split('/').map(decodeURIComponent);
    headerMeta = {
      title: parts[1] ? `${parts[0]} · ${parts[1]}` : parts[0],
      crumb: parts[1] ? `${parts[0].toUpperCase()} / ${parts[1].toUpperCase()}` : parts[0].toUpperCase(),
    };
  }
  headerMeta = headerMeta || { title: 'NOVA RESULTS', crumb: 'PAINEL' };

  const navBtnStyle = (active: boolean) => ({
    width: '100%',
    justifyContent: 'flex-start',
    px: 1.5,
    py: 1.05,
    mb: 0.35,
    borderRadius: 2.2,
    fontSize: 12.5,
    fontWeight: active ? 700 : 500,
    color: active ? '#FFFFFF' : '#D7E6F4',
    backgroundColor: active ? '#1E5486' : 'transparent',
    '&:hover': { backgroundColor: '#1E5486', color: '#FFFFFF' },
  });

  const sidebarContent = (
    <Box
      sx={{
        width: SIDEBAR_WIDTH,
        minHeight: '100%',
        background: 'linear-gradient(180deg, #102C50 0%, #0B2340 100%)',
        color: '#FFFFFF',
        px: 1.75,
        py: 2.5,
        display: 'flex',
        flexDirection: 'column',
        gap: 2.2,
      }}
    >
      {/* Brand */}
      <Box sx={{ px: 1, pb: 1.5, borderBottom: '1px solid rgba(255,255,255,0.12)', textAlign: 'center' }}>
        <Box
          component="img"
          src="/assets/logo-sidebar.png"
          alt="Nova Proteção"
          sx={{ width: '100%', maxHeight: 52, objectFit: 'contain', filter: 'brightness(0) invert(1)', mb: 0.75 }}
        />
        <Typography sx={{ fontSize: 9, letterSpacing: '1.3px', color: '#8DC4F0', fontWeight: 800 }}>
          NOVA RESULTS · PERFORMANCE INTELLIGENCE
        </Typography>
      </Box>

      {/* Painel de Controle */}
      <Box>
        <Typography sx={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#88A9C9', fontWeight: 800, px: 1.5, mb: 0.75 }}>
          PAINEL DE CONTROLE
        </Typography>
        {canAccess('Dashboard') && (
          <Button startIcon={<DashboardRoundedIcon />} sx={navBtnStyle(location.pathname === '/')} onClick={() => go('/')}>
            Visão geral / Dashboard
          </Button>
        )}
        {canAccess('Indicadores') && (
          <Button
            startIcon={<TrackChangesRoundedIcon />}
            sx={navBtnStyle(location.pathname === '/indicadores')}
            onClick={() => go('/indicadores')}
          >
            Indicadores
          </Button>
        )}
        {canAccess('ServicePulse') && (
          <Button
            startIcon={<MonitorHeartRoundedIcon />}
            sx={navBtnStyle(location.pathname === '/service-pulse')}
            onClick={() => go('/service-pulse')}
          >
            Service Pulse
          </Button>
        )}
        {canAccess('Relatorios') && (
          <Button
            startIcon={<AssessmentRoundedIcon />}
            sx={navBtnStyle(location.pathname === '/relatorios')}
            onClick={() => go('/relatorios')}
          >
            Relatórios
          </Button>
        )}
        {canAccess('Ranking') && (
          <Button
            startIcon={<EmojiEventsRoundedIcon />}
            sx={navBtnStyle(location.pathname === '/ranking')}
            onClick={() => go('/ranking')}
          >
            Ranking
          </Button>
        )}
      </Box>

      {/* Departamentos */}
      <Box>
        <Typography sx={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#88A9C9', fontWeight: 800, px: 1.5, mb: 0.75 }}>
          DEPARTAMENTOS
        </Typography>
        {departments
          .filter((d) => canAccess(`Departamento:${d.name}`))
          .map((dept) => {
            const deptPath = `/departamento/${encodeURIComponent(dept.name)}`;
            const active = location.pathname.startsWith(deptPath);
            if (dept.hasStages && dept.stages.length > 0) {
              return (
                <Box key={dept.id}>
                  <Button
                    startIcon={<BusinessCenterRoundedIcon />}
                    endIcon={sinistroOpen ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
                    sx={{ ...navBtnStyle(active), justifyContent: 'space-between' }}
                    onClick={() => {
                      setSinistroOpen((o) => !o);
                      if (!active) go(`${deptPath}/${encodeURIComponent(dept.stages[0])}`);
                    }}
                  >
                    <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
                      {dept.name}
                    </Box>
                  </Button>
                  <Collapse in={sinistroOpen}>
                    <Box sx={{ ml: 2.5, pl: 1, borderLeft: '1px solid #3B5F82', my: 0.5 }}>
                      {dept.stages.map((st, idx) => {
                        const stPath = `${deptPath}/${encodeURIComponent(st)}`;
                        const stActive = location.pathname === stPath;
                        return (
                          <Button
                            key={st}
                            size="small"
                            sx={{ ...navBtnStyle(stActive), fontSize: 11.5, py: 0.7 }}
                            onClick={() => go(stPath)}
                          >
                            {String(idx + 1).padStart(2, '0')} · {st}
                          </Button>
                        );
                      })}
                    </Box>
                  </Collapse>
                </Box>
              );
            }
            return (
              <Button
                key={dept.id}
                startIcon={<BusinessCenterRoundedIcon />}
                sx={navBtnStyle(active)}
                onClick={() => go(deptPath)}
              >
                {dept.name}
              </Button>
            );
          })}
      </Box>

      {/* Base de Conhecimento */}
      {(canAccess('Documentos') || canAccess('Academia')) && (
        <Box>
          <Typography sx={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#88A9C9', fontWeight: 800, px: 1.5, mb: 0.75 }}>
            BASE DE CONHECIMENTO
          </Typography>
          {canAccess('Documentos') && (
            <Button
              startIcon={<DescriptionRoundedIcon />}
              sx={navBtnStyle(location.pathname === '/documentos')}
              onClick={() => go('/documentos')}
            >
              Documento Operacional
            </Button>
          )}
          {canAccess('Academia') && (
            <Box>
              <Button
                startIcon={<SchoolRoundedIcon />}
                endIcon={academyOpen ? <ExpandLessRoundedIcon /> : <ExpandMoreRoundedIcon />}
                sx={{ ...navBtnStyle(location.pathname.startsWith('/academia')), justifyContent: 'space-between' }}
                onClick={() => {
                  setAcademyOpen((o) => !o);
                  if (!location.pathname.startsWith('/academia')) go('/academia');
                }}
              >
                <Box component="span" sx={{ flex: 1, textAlign: 'left' }}>
                  Nova Academia
                </Box>
              </Button>
              <Collapse in={academyOpen}>
                <Box sx={{ ml: 2.5, pl: 1, borderLeft: '1px solid #3B5F82', my: 0.5 }}>
                  <Button
                    size="small"
                    sx={{ ...navBtnStyle(location.pathname === '/academia' && !location.search.includes('contrato')), fontSize: 11.5, py: 0.7 }}
                    onClick={() => go('/academia')}
                  >
                    Videoaulas
                  </Button>
                  <Button
                    size="small"
                    sx={{ ...navBtnStyle(location.search.includes('contrato')), fontSize: 11.5, py: 0.7 }}
                    onClick={() => go('/academia?secao=contrato')}
                  >
                    Contrato de Participação
                  </Button>
                </Box>
              </Collapse>
            </Box>
          )}
        </Box>
      )}

      {/* Administração */}
      {(canAccess('Equipe') || canAccess('Configuracoes') || canAccess('Integracoes')) && (
        <Box>
          <Typography sx={{ fontSize: 9.5, letterSpacing: '1.4px', color: '#88A9C9', fontWeight: 800, px: 1.5, mb: 0.75 }}>
            ADMINISTRAÇÃO DO SISTEMA
          </Typography>
          {canAccess('Equipe') && (
            <Button startIcon={<GroupRoundedIcon />} sx={navBtnStyle(location.pathname === '/equipe')} onClick={() => go('/equipe')}>
              Usuários e permissões
            </Button>
          )}
          {canAccess('Configuracoes') && (
            <Button
              startIcon={<SettingsRoundedIcon />}
              sx={navBtnStyle(location.pathname === '/configuracoes')}
              onClick={() => go('/configuracoes')}
            >
              Configurações
            </Button>
          )}
          {canAccess('Integracoes') && (
            <Button
              startIcon={<SyncAltRoundedIcon />}
              sx={navBtnStyle(location.pathname === '/integracoes')}
              onClick={() => go('/integracoes')}
            >
              Integrações
            </Button>
          )}
        </Box>
      )}

      <Box sx={{ mt: 'auto', pt: 2, borderTop: '1px solid rgba(255,255,255,0.12)', px: 1 }}>
        <Typography sx={{ fontSize: 10.5, color: '#A8C7E4', fontWeight: 700 }}>NOVA PROTEÇÃO</Typography>
        <Typography sx={{ fontSize: 10, color: '#78BDEC' }}>Ambiente Local · Mock API Ativo</Typography>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', backgroundColor: '#F3F6FA' }}>
      {/* Desktop Sidebar */}
      {!isMobile && !desktopCollapsed && (
        <Box component="aside" sx={{ width: SIDEBAR_WIDTH, flexShrink: 0 }}>
          <Box sx={{ position: 'sticky', top: 0, height: '100vh', overflowY: 'auto' }}>{sidebarContent}</Box>
        </Box>
      )}

      {/* Mobile Drawer */}
      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} PaperProps={{ sx: { width: SIDEBAR_WIDTH } }}>
        {sidebarContent}
      </Drawer>

      {/* Main Content Area */}
      <Box component="main" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Box
          component="header"
          sx={{
            height: 70,
            backgroundColor: '#FFFFFF',
            borderBottom: '1px solid #E2E9F1',
            px: { xs: 2, sm: 3.5 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            position: 'sticky',
            top: 0,
            zIndex: 10,
            gap: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
            <IconButton
              onClick={() => (isMobile ? setMobileOpen(true) : setDesktopCollapsed((c) => !c))}
              sx={{ border: '1px solid #E2E9F1', borderRadius: 2 }}
              aria-label="Alternar menu lateral"
            >
              <MenuRoundedIcon fontSize="small" />
            </IconButton>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 10, color: '#64748B', letterSpacing: '0.7px', fontWeight: 700 }} noWrap>
                NOVA RESULTS / {headerMeta.crumb}
              </Typography>
              <Typography variant="h6" sx={{ fontSize: { xs: 15, sm: 18 }, lineHeight: 1.2 }} noWrap>
                {headerMeta.title}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Chip
              label={data?.integrations.ileva.status === 'connected' ? '● ILEVA SGA CONECTADO' : 'ILEVA CONFIGURADO'}
              size="small"
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                fontSize: 10,
                fontWeight: 800,
                backgroundColor: data?.integrations.ileva.status === 'connected' ? '#E7F6EF' : '#FFF4DC',
                color: data?.integrations.ileva.status === 'connected' ? '#159568' : '#966410',
                border: data?.integrations.ileva.status === 'connected' ? '1px solid #B9E6D2' : '1px solid #F0DFB9',
              }}
            />
            <Tooltip title="Sincronizar dados reais da API Ileva SGA (últimos 30 dias)">
              <Button
                variant="outlined"
                size="small"
                disabled={syncing}
                startIcon={<SyncRoundedIcon fontSize="small" />}
                onClick={() => void syncIleva()}
                sx={{ display: { xs: 'none', md: 'inline-flex' }, borderColor: '#D6E4F0', color: '#173E68' }}
              >
                {syncing ? 'Sincronizando...' : 'Sincronizar Ileva'}
              </Button>
            </Tooltip>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Avatar
                src={user?.photo || undefined}
                sx={{ width: 34, height: 34, bgcolor: '#E3F1FC', color: '#176BB2', fontSize: 12, fontWeight: 800 }}
              >
                {(user?.name || 'NP').slice(0, 2).toUpperCase()}
              </Avatar>
              <Box sx={{ display: { xs: 'none', sm: 'block' }, lineHeight: 1.2 }}>
                <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#172B42' }}>{user?.name}</Typography>
                <Typography sx={{ fontSize: 10.5, color: '#64748B' }}>{user?.role}</Typography>
              </Box>
            </Box>
            <Tooltip title="Sair">
              <IconButton onClick={() => void logout()} size="small" sx={{ border: '1px solid #E2E9F1', borderRadius: 2 }}>
                <LogoutRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>

        <Box sx={{ flex: 1, maxWidth: 1560, width: '100%', mx: 'auto', p: { xs: 2, sm: 3.5 } }}>
          {children}
        </Box>

        <Box component="footer" sx={{ textAlign: 'center', color: '#94A3B8', fontSize: 10, py: 2 }}>
          NOVA RESULTS · NOVA PROTEÇÃO · AMBIENTE LOCAL COM MOCK DE API
        </Box>
      </Box>

      <WelcomeModal />
    </Box>
  );
};
