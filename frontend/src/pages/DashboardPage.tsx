import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  Stack,
  Typography,
} from '@mui/material';
import ForumRoundedIcon from '@mui/icons-material/ForumRounded';
import AccessTimeRoundedIcon from '@mui/icons-material/AccessTimeRounded';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import StarRoundedIcon from '@mui/icons-material/StarRounded';
import TrackChangesRoundedIcon from '@mui/icons-material/TrackChangesRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { useNavigate } from 'react-router-dom';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';
import { MetricCard } from '../components/MetricCard';
import { calcAchievement, formatDuration } from '../utils/indicatorMath';
import type { ServicePulseResponse } from '../types/results';

export const DashboardPage: React.FC = () => {
  const { data } = useResults();
  const navigate = useNavigate();
  const [pulse, setPulse] = useState<ServicePulseResponse | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getServicePulse({})
      .then((res) => {
        if (active) setPulse(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [data?.integrations.lastSync]);

  const deptSummary = useMemo(() => {
    const depts = data?.departments || [];
    const inds = data?.indicators || [];
    return depts.map((d) => {
      const list = inds.filter((i) => i.department === d.name);
      const scores = list.map(calcAchievement).filter((v): v is number => v !== null);
      const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      const achieved = scores.filter((s) => s >= 100).length;
      return { name: d.name, total: list.length, avg, achieved };
    });
  }, [data]);

  const overallIndAvg = useMemo(() => {
    const inds = data?.indicators || [];
    const scores = inds.map(calcAchievement).filter((v): v is number => v !== null);
    return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  }, [data]);

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Visão geral da operação</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Indicadores consolidados de atendimento (Service Pulse) e metas departamentais da Nova Proteção.
          </Typography>
        </Box>
        <Chip
          label="SERVICE PULSE · MOCK LOCAL ATIVO"
          size="small"
          sx={{ fontWeight: 800, fontSize: 10.5, bgcolor: '#FFF4DC', color: '#966410', border: '1px solid #F0DFB9' }}
        />
      </Box>

      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} lg={2.4}>
          <MetricCard
            title="Atendimentos no período"
            value={pulse ? pulse.kpis.total.toLocaleString('pt-BR') : '—'}
            note="Volume consolidado (EZ Chat Mock)"
            icon={<ForumRoundedIcon fontSize="small" />}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <MetricCard
            title="Tempo médio de atendimento"
            value={pulse ? formatDuration(pulse.kpis.avgDurationSec) : '—'}
            note="Meta operacional: 06m 00s"
            icon={<AccessTimeRoundedIcon fontSize="small" />}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <MetricCard
            title="Primeira resposta média"
            value={pulse ? formatDuration(pulse.kpis.avgFirstResponseSec) : '—'}
            note="Agilidade no primeiro contato"
            icon={<BoltRoundedIcon fontSize="small" />}
          />
        </Grid>
        <Grid item xs={12} sm={6} lg={2.4}>
          <MetricCard
            title="Índice de satisfação"
            value={pulse ? `${pulse.kpis.csat.toFixed(1).replace('.', ',')}%` : '—'}
            note="Avaliações positivas (CSAT)"
            icon={<StarRoundedIcon fontSize="small" />}
          />
        </Grid>
        <Grid item xs={12} sm={12} lg={2.4}>
          <MetricCard
            title="Média geral dos indicadores"
            value={`${overallIndAvg.toFixed(1).replace('.', ',')}%`}
            note={`${data?.indicators.length || 0} indicadores monitorados`}
            icon={<TrackChangesRoundedIcon fontSize="small" />}
          />
        </Grid>
      </Grid>

      <Alert severity="info" sx={{ borderRadius: 2.5, border: '1px solid #D7E9F8', bgcolor: '#EEF6FD', color: '#173E68' }}>
        <b>Ambiente local com Mock de API:</b> Todos os dados de atendimento, metas e lançamentos são persistidos localmente em SQLite (<code>storage/novaresults.sqlite</code>). Quando conectarmos as APIs reais do EZ Chat e Ileva SGA, as telas manterão exatamente este mesmo contrato.
      </Alert>

      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={7}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box>
                  <Typography variant="h6" sx={{ fontSize: 15 }}>Atingimento médio por departamento</Typography>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                    Clique em uma área para gerenciar indicadores, histórico mensal e planos de ação.
                  </Typography>
                </Box>
                <Button size="small" endIcon={<ArrowForwardRoundedIcon />} onClick={() => navigate('/indicadores')}>
                  Ver todos
                </Button>
              </Box>

              <Stack spacing={1.75}>
                {deptSummary.map((d) => (
                  <Box
                    key={d.name}
                    onClick={() => navigate(d.name === 'Sinistro' ? '/departamento/Sinistro/Comunicado' : `/departamento/${encodeURIComponent(d.name)}`)}
                    sx={{ cursor: 'pointer', '&:hover': { opacity: 0.9 } }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 700, color: '#172B42' }}>{d.name}</Typography>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: d.avg >= 100 ? '#159568' : '#246AA7' }}>
                        {d.avg.toFixed(1)}% · {d.achieved}/{d.total} metas
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={Math.min(100, d.avg)}
                      sx={{
                        height: 8,
                        borderRadius: 99,
                        bgcolor: '#E8EFF6',
                        '& .MuiLinearProgress-bar': {
                          borderRadius: 99,
                          background: d.avg >= 100
                            ? 'linear-gradient(90deg, #159568, #31B68B)'
                            : 'linear-gradient(90deg, #1E70BA, #64B8F5)',
                        },
                      }}
                    />
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={5}>
          <Stack spacing={2}>
            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Acompanhe a operação em detalhes</Typography>
                <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 2 }}>
                  Acesse o Service Pulse para aplicar 10 filtros combináveis por equipe, atendente, fila, canal e avaliação.
                </Typography>
                <Button variant="contained" endIcon={<ArrowForwardRoundedIcon />} onClick={() => navigate('/service-pulse')}>
                  Abrir Service Pulse
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardContent sx={{ p: 2.5 }}>
                <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Últimas atividades auditadas</Typography>
                <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 1.5 }}>
                  Registro automático de lançamentos, sincronizações e alterações administrativas.
                </Typography>
                <Stack spacing={1}>
                  {(data?.auditLogs || []).slice(0, 5).map((log) => (
                    <Box key={log.id} sx={{ p: 1.25, borderRadius: 2, bgcolor: '#F8FAFD', border: '1px solid #EDF1F6' }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#172B42' }}>
                        {log.entity} <Box component="span" sx={{ color: '#246AA7', fontWeight: 600 }}>({log.action})</Box>
                      </Typography>
                      <Typography sx={{ fontSize: 11, color: '#64748B' }}>
                        {log.userName} · {log.details} · {log.createdAt}
                      </Typography>
                    </Box>
                  ))}
                  {(!data?.auditLogs || data.auditLogs.length === 0) && (
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                      Nenhuma ação registrada ainda nesta sessão.
                    </Typography>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
};
