import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import FilterAltRoundedIcon from '@mui/icons-material/FilterAltRounded';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../services/api';
import { useResults } from '../context/ResultsContext';
import { formatDuration } from '../utils/indicatorMath';
import type { ServicePulseFilters, ServicePulseResponse } from '../types/results';

const EMPTY_FILTERS: ServicePulseFilters = {
  start: '2026-11-01',
  end: '2026-12-22',
  team: 'Todos',
  agent: 'Todos',
  queue: 'Todas',
  status: 'Todos',
  channel: 'Todos',
  rating: 'Todas',
  subject: 'Todos',
  segment: 'Todos',
};

const STATUS_COLORS: Record<string, string> = {
  Concluído: '#25A879',
  'Em andamento': '#2799D0',
  Pendente: '#F0B84B',
  Abandonado: '#E87979',
};

export const ServicePulsePage: React.FC = () => {
  const { data } = useResults();
  const [filters, setFilters] = useState<ServicePulseFilters>(EMPTY_FILTERS);
  const [pulse, setPulse] = useState<ServicePulseResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (f: ServicePulseFilters) => {
    setLoading(true);
    try {
      const res = await api.getServicePulse(f);
      setPulse(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(filters);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.integrations.lastSync]);

  const handleApply = () => void load(filters);
  const handleReset = () => {
    setFilters(EMPTY_FILTERS);
    void load(EMPTY_FILTERS);
  };

  const opts = pulse?.options;
  const maxTeam = Math.max(1, ...(pulse?.byTeam.map((t) => t.count) || [1]));

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.5px', color: '#246AA7' }}>
            CENTRAL DE INTELIGÊNCIA · ATENDIMENTO
          </Typography>
          <Typography variant="h5">Service Pulse</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Acompanhe volume, produtividade, qualidade e experiência dos associados com filtros dinâmicos.
          </Typography>
        </Box>
        <Chip
          label="● MOCK EZ CHAT ATIVO · DADOS SIMULADOS EM SQLITE"
          size="small"
          sx={{ bgcolor: '#E8F5EF', color: '#267D5B', border: '1px solid #CCE9DB', fontWeight: 800, fontSize: 10.5 }}
        />
      </Box>

      <Grid container spacing={2.5} alignItems="flex-start">
        {/* Lateral de 10 Filtros */}
        <Grid item xs={12} md={3}>
          <Card sx={{ position: { md: 'sticky' }, top: 86 }}>
            <CardContent sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pb: 1.5, mb: 1.5, borderBottom: '1px solid #EDF1F5' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <FilterAltRoundedIcon color="primary" fontSize="small" />
                  <Box>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 800 }}>Filtros (10)</Typography>
                    <Typography sx={{ fontSize: 10.5, color: 'text.secondary' }}>Personalize sua análise</Typography>
                  </Box>
                </Box>
                <Button size="small" onClick={handleReset} sx={{ minWidth: 0, p: 0.75 }} title="Limpar filtros">
                  <RestartAltRoundedIcon fontSize="small" />
                </Button>
              </Box>

              <Stack spacing={1.25}>
                <TextField type="date" label="Início" size="small" fullWidth InputLabelProps={{ shrink: true }} value={filters.start} onChange={(e) => setFilters({ ...filters, start: e.target.value })} />
                <TextField type="date" label="Término" size="small" fullWidth InputLabelProps={{ shrink: true }} value={filters.end} onChange={(e) => setFilters({ ...filters, end: e.target.value })} />
                <TextField select label="Equipe" size="small" fullWidth value={filters.team} onChange={(e) => setFilters({ ...filters, team: e.target.value })}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {(opts?.teams || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Atendente" size="small" fullWidth value={filters.agent} onChange={(e) => setFilters({ ...filters, agent: e.target.value })}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {(opts?.agents || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Fila de atendimento" size="small" fullWidth value={filters.queue} onChange={(e) => setFilters({ ...filters, queue: e.target.value })}>
                  <MenuItem value="Todas">Todas</MenuItem>
                  {(opts?.queues || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Status" size="small" fullWidth value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {(opts?.statuses || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Canal" size="small" fullWidth value={filters.channel} onChange={(e) => setFilters({ ...filters, channel: e.target.value })}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {(opts?.channels || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Avaliação" size="small" fullWidth value={filters.rating} onChange={(e) => setFilters({ ...filters, rating: e.target.value })}>
                  <MenuItem value="Todas">Todas</MenuItem>
                  {(opts?.ratings || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Assunto" size="small" fullWidth value={filters.subject} onChange={(e) => setFilters({ ...filters, subject: e.target.value })}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {(opts?.subjects || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>
                <TextField select label="Segmento" size="small" fullWidth value={filters.segment} onChange={(e) => setFilters({ ...filters, segment: e.target.value })}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {(opts?.segments || []).map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}
                </TextField>

                <Button variant="contained" fullWidth onClick={handleApply} disabled={loading} sx={{ mt: 0.5 }}>
                  {loading ? 'Filtrando...' : 'Aplicar filtros'}
                </Button>
                <Button variant="text" size="small" fullWidth onClick={handleReset} sx={{ color: 'text.secondary' }}>
                  Limpar seleção
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Área Principal */}
        <Grid item xs={12} md={9}>
          <Stack spacing={2}>
            <Grid container spacing={2}>
              <Grid item xs={6} lg={3}>
                <Card sx={{ p: 2 }}>
                  <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748B', letterSpacing: '0.7px' }}>ATENDIMENTOS</Typography>
                  <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50', my: 0.75 }}>
                    {pulse ? pulse.kpis.total.toLocaleString('pt-BR') : '—'}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: '#159568', fontWeight: 700 }}>Base filtrada em tempo real</Typography>
                </Card>
              </Grid>
              <Grid item xs={6} lg={3}>
                <Card sx={{ p: 2 }}>
                  <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748B', letterSpacing: '0.7px' }}>TMA</Typography>
                  <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50', my: 0.75 }}>
                    {pulse ? formatDuration(pulse.kpis.avgDurationSec) : '—'}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Meta operacional: 06m 00s</Typography>
                </Card>
              </Grid>
              <Grid item xs={6} lg={3}>
                <Card sx={{ p: 2 }}>
                  <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748B', letterSpacing: '0.7px' }}>1ª RESPOSTA MÉDIA</Typography>
                  <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50', my: 0.75 }}>
                    {pulse ? formatDuration(pulse.kpis.avgFirstResponseSec) : '—'}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: '#159568', fontWeight: 700 }}>Tempo até 1º contato</Typography>
                </Card>
              </Grid>
              <Grid item xs={6} lg={3}>
                <Card sx={{ p: 2 }}>
                  <Typography sx={{ fontSize: 10, fontWeight: 800, color: '#64748B', letterSpacing: '0.7px' }}>SATISFAÇÃO (CSAT)</Typography>
                  <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50', my: 0.75 }}>
                    {pulse ? `${pulse.kpis.csat.toFixed(1).replace('.', ',')}%` : '—'}
                  </Typography>
                  <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Meta de qualidade: 90%</Typography>
                </Card>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid item xs={12} lg={7}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.25 }}>
                    <Typography variant="h6" sx={{ fontSize: 14.5, mb: 0.25 }}>Volume de atendimentos</Typography>
                    <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mb: 1.5 }}>
                      Distribuição diária (recebidos vs. concluídos)
                    </Typography>
                    <Box sx={{ height: 220 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={pulse?.dailyVolume || []}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EDF1F5" />
                          <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} width={34} />
                          <RechartsTooltip />
                          <Area type="monotone" dataKey="received" name="Recebidos" stroke="#1598D2" fill="#1598D2" fillOpacity={0.18} strokeWidth={2.5} />
                          <Area type="monotone" dataKey="completed" name="Concluídos" stroke="#31B68B" fill="#31B68B" fillOpacity={0.12} strokeWidth={2} />
                        </AreaChart>
                      </ResponsiveContainer>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} lg={5}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.25 }}>
                    <Typography variant="h6" sx={{ fontSize: 14.5, mb: 0.25 }}>Status dos atendimentos</Typography>
                    <Typography sx={{ fontSize: 11.5, color: 'text.secondary', mb: 1.5 }}>Distribuição por situação</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                      <Box sx={{ width: 155, height: 155 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={pulse?.statusDistribution || []}
                              dataKey="count"
                              nameKey="name"
                              innerRadius={45}
                              outerRadius={70}
                              paddingAngle={2}
                            >
                              {(pulse?.statusDistribution || []).map((entry) => (
                                <Cell key={entry.name} fill={STATUS_COLORS[entry.name] || '#246AA7'} />
                              ))}
                            </Pie>
                            <RechartsTooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </Box>
                      <Stack spacing={1} sx={{ flex: 1, minWidth: 130 }}>
                        {(pulse?.statusDistribution || []).map((s) => (
                          <Box key={s.name} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box sx={{ width: 9, height: 9, borderRadius: 0.75, bgcolor: STATUS_COLORS[s.name] || '#246AA7' }} />
                              <span>{s.name}</span>
                            </Box>
                            <b>{s.pct}%</b>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            <Grid container spacing={2}>
              <Grid item xs={12} md={4}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.25 }}>
                    <Typography variant="h6" sx={{ fontSize: 14.5, mb: 1.5 }}>Atendimentos por equipe</Typography>
                    <Stack spacing={1.25}>
                      {(pulse?.byTeam || []).map((t) => (
                        <Box key={t.name} sx={{ display: 'grid', gridTemplateColumns: '86px 1fr 38px', gap: 1, alignItems: 'center' }}>
                          <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }} noWrap>{t.name}</Typography>
                          <LinearProgress
                            variant="determinate"
                            value={(t.count / maxTeam) * 100}
                            sx={{ height: 8, borderRadius: 99, bgcolor: '#EDF2F6', '& .MuiLinearProgress-bar': { borderRadius: 99, background: 'linear-gradient(90deg, #1688C5, #39B1CF)' } }}
                          />
                          <Typography sx={{ fontSize: 11.5, fontWeight: 800, textAlign: 'right' }}>{t.count}</Typography>
                        </Box>
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} md={4}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.25 }}>
                    <Typography variant="h6" sx={{ fontSize: 14.5, mb: 1.5 }}>Atendimentos por canal</Typography>
                    <Stack spacing={1.25}>
                      {(pulse?.byChannel || []).map((c) => (
                        <Box key={c.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1, borderRadius: 2, bgcolor: '#F8FAFD' }}>
                          <Box>
                            <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>{c.name}</Typography>
                            <Typography sx={{ fontSize: 10.5, color: 'text.secondary' }}>{c.count} conversas</Typography>
                          </Box>
                          <Typography sx={{ fontSize: 14, fontWeight: 900, color: '#102C50' }}>{c.pct}%</Typography>
                        </Box>
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} md={4}>
                <Card sx={{ height: '100%' }}>
                  <CardContent sx={{ p: 2.25 }}>
                    <Typography variant="h6" sx={{ fontSize: 14.5, mb: 1.5 }}>Qualidade e produtividade</Typography>
                    <Stack spacing={1.75}>
                      {[
                        { label: 'Resolução no 1º contato (FCR)', val: pulse?.kpis.fcrRate ?? 0, color: '#159568' },
                        { label: 'Taxa de abandono', val: pulse?.kpis.abandonRate ?? 0, color: '#C94B54' },
                        { label: 'Avaliações positivas (CSAT)', val: pulse?.kpis.csat ?? 0, color: '#246AA7' },
                      ].map((q) => (
                        <Box key={q.label}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                            <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{q.label}</Typography>
                            <Typography sx={{ fontSize: 12, fontWeight: 800 }}>{q.val.toFixed(1)}%</Typography>
                          </Box>
                          <LinearProgress
                            variant="determinate"
                            value={Math.min(100, q.val)}
                            sx={{ height: 8, borderRadius: 99, bgcolor: '#EDF2F6', '& .MuiLinearProgress-bar': { bgcolor: q.color, borderRadius: 99 } }}
                          />
                        </Box>
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            </Grid>

            <Alert severity="info" sx={{ borderRadius: 2.5 }}>
              <b>Modo Mock Local:</b> Todos os filtros acima estão consultando o servidor local (<code>/api.php?action=service_pulse</code>) em tempo real sobre 720+ atendimentos simulados. Na etapa de integração real, basta apontar o mesmo endpoint para a API do EZ Chat.
            </Alert>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
};
