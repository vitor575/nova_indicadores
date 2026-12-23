import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useResults } from '../context/ResultsContext';
import { MetricCard } from '../components/MetricCard';
import {
  AVAILABLE_YEARS,
  calcAchievement,
  exportIndicatorsCsv,
  formatValue,
  indicatorPeriodRecords,
  MONTH_LABELS,
} from '../utils/indicatorMath';

export const ReportsPage: React.FC = () => {
  const { data } = useResults();
  const [dept, setDept] = useState('Todos');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('Todos');
  const [year, setYear] = useState('Todos');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const indicators = data?.indicators || [];
  const departments = data?.departments || [];

  const rows = useMemo(() => {
    if (startDate && endDate && startDate > endDate) return [];
    const q = query.trim().toLowerCase();
    return indicators.filter((ind) => {
      if (dept !== 'Todos' && ind.department !== dept) return false;
      if (q && !ind.name.toLowerCase().includes(q)) return false;
      const pct = calcAchievement(ind);
      if (status === 'Alcançada' && (pct === null || pct < 100)) return false;
      if (status === 'Não alcançada' && (pct === null || pct >= 100)) return false;
      if (status === 'Sem resultado' && pct !== null) return false;
      if (year !== 'Todos' || startDate || endDate) {
        return indicatorPeriodRecords(ind, year, startDate, endDate).length > 0;
      }
      return true;
    });
  }, [indicators, dept, query, status, year, startDate, endDate]);

  const stats = useMemo(() => {
    return departments
      .map((d) => {
        const arr = rows.filter((r) => r.department === d.name);
        const scores = arr.map(calcAchievement).filter((v): v is number => v !== null);
        const score = scores.length ? Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1)) : null;
        return {
          name: d.name,
          count: arr.length,
          score,
          achieved: scores.filter((v) => v >= 100).length,
        };
      })
      .filter((x) => x.count > 0);
  }, [departments, rows]);

  const trendData = useMemo(() => {
    const targetYr = year === 'Todos' ? '2026' : year;
    return MONTH_LABELS.map((label, m) => {
      const vals = rows
        .filter((i) => i.direction !== 'qualitative')
        .map((i) => {
          const v = i.historyByYear?.[targetYr]?.[m];
          if (v === null || v === undefined) return null;
          return calcAchievement({ direction: i.direction, actual: v, target: i.target });
        })
        .filter((v): v is number => v !== null);
      return {
        month: label,
        media: vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null,
      };
    });
  }, [rows, year]);

  const scores = rows.map(calcAchievement).filter((v): v is number => v !== null);
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  const ach = scores.filter((v) => v >= 100).length;
  const below = scores.filter((v) => v < 100).length;

  const reset = () => {
    setDept('Todos');
    setQuery('');
    setStatus('Todos');
    setYear('Todos');
    setStartDate('');
    setEndDate('');
  };

  const heatBg = (score: number | null) => {
    if (score === null) return { bg: '#F1F5F9', color: '#475569', border: '#CBD5E1' };
    if (score >= 100) return { bg: '#E7F6EF', color: '#117A54', border: '#B9E6D2' };
    if (score >= 85) return { bg: '#EAF4FC', color: '#1B5E96', border: '#C7E0F6' };
    return { bg: '#FFF4DC', color: '#996510', border: '#F0DFB9' };
  };

  return (
    <Stack spacing={2.5}>
      <Card
        sx={{
          p: 3,
          color: '#FFFFFF',
          background: 'linear-gradient(115deg, #102C50 0%, #173E68 58%, #286DA8 100%)',
          borderColor: '#244F7B',
        }}
      >
        <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.6px', color: '#9CC9ED' }}>
          NOVA PROTEÇÃO · INTELIGÊNCIA GERENCIAL
        </Typography>
        <Typography variant="h5" sx={{ color: '#FFFFFF', mt: 0.75, mb: 0.5 }}>
          Central de performance e relatórios
        </Typography>
        <Typography sx={{ fontSize: 13, color: '#D0E2F2' }}>
          Visão consolidada dos resultados, metas, tendências e mapa de calor por departamento.
        </Typography>
      </Card>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Typography variant="h6" sx={{ fontSize: 14.5 }}>Filtros de análise</Typography>
            <Button variant="outlined" size="small" startIcon={<RestartAltRoundedIcon />} onClick={reset}>
              Limpar filtros
            </Button>
          </Box>
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6} md={2}>
              <TextField select fullWidth size="small" label="Departamento" value={dept} onChange={(e) => setDept(e.target.value)}>
                <MenuItem value="Todos">Todos</MenuItem>
                {departments.map((d) => (
                  <MenuItem key={d.id} value={d.name}>{d.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={2.5}>
              <TextField fullWidth size="small" label="Buscar indicador" value={query} onChange={(e) => setQuery(e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField select fullWidth size="small" label="Situação" value={status} onChange={(e) => setStatus(e.target.value)}>
                <MenuItem value="Todos">Todas</MenuItem>
                <MenuItem value="Alcançada">Meta alcançada</MenuItem>
                <MenuItem value="Não alcançada">Abaixo da meta</MenuItem>
                <MenuItem value="Sem resultado">Sem resultado</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={1.5}>
              <TextField select fullWidth size="small" label="Ano" value={year} onChange={(e) => setYear(e.target.value)}>
                <MenuItem value="Todos">Todos</MenuItem>
                {AVAILABLE_YEARS.map((y) => (
                  <MenuItem key={y} value={String(y)}>{y}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={6} md={2}>
              <TextField type="date" fullWidth size="small" label="Data inicial" InputLabelProps={{ shrink: true }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Grid>
            <Grid item xs={6} md={2}>
              <TextField type="date" fullWidth size="small" label="Data final" InputLabelProps={{ shrink: true }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2}>
        <Grid item xs={6} md={3}>
          <MetricCard title="Indicadores analisados" value={rows.length} note="Conforme filtros" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Atingimento médio" value={avg === null ? '—' : `${avg.toFixed(1)}%`} note="Média dos calculáveis" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Metas alcançadas" value={ach} note={`${scores.length ? ((ach / scores.length) * 100).toFixed(1) : '0.0'}% dos calculáveis`} />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Em atenção" value={below} note="Abaixo de 100% da meta" />
        </Grid>
      </Grid>

      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Atingimento por departamento</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>Comparativo da média de performance</Typography>
              <Box sx={{ height: 250 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats} layout="vertical" margin={{ left: 10, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EEF4" />
                    <XAxis type="number" unit="%" tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="name" width={100} tick={{ fontSize: 11 }} />
                    <RechartsTooltip />
                    <Bar dataKey="score" name="Atingimento (%)" radius={[0, 6, 6, 0]}>
                      {stats.map((s) => (
                        <Cell key={s.name} fill={s.score === null ? '#CBD5E1' : s.score >= 100 ? '#159568' : s.score >= 85 ? '#246AA7' : '#C88718'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} lg={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Evolução mensal (Tendência)</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>Média mensal de atingimento ao longo do ano</Typography>
              <Box sx={{ height: 250 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E8EEF4" />
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis unit="%" tick={{ fontSize: 11 }} />
                    <RechartsTooltip />
                    <Line type="monotone" dataKey="media" name="Média (%)" stroke="#246AA7" strokeWidth={3} dot={{ r: 4 }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Mapa de Calor */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Mapa de calor por departamento</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
            Cores indicam o nível médio de atingimento dos indicadores filtrados.
          </Typography>
          <Grid container spacing={1.5}>
            {stats.map((s) => {
              const sty = heatBg(s.score);
              return (
                <Grid item xs={6} sm={4} md={3} lg={2} key={s.name}>
                  <Box sx={{ p: 2, borderRadius: 2.5, bgcolor: sty.bg, color: sty.color, border: `1px solid ${sty.border}` }}>
                    <Typography sx={{ fontSize: 12, fontWeight: 700 }}>{s.name}</Typography>
                    <Typography sx={{ fontSize: 22, fontWeight: 900, my: 0.5 }}>
                      {s.score === null ? '—' : `${s.score.toFixed(1)}%`}
                    </Typography>
                    <Typography sx={{ fontSize: 10.5 }}>
                      {s.count} ind. · {s.achieved} metas
                    </Typography>
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </CardContent>
      </Card>

      {/* Tabela detalhada + Exportação CSV */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography variant="h6" sx={{ fontSize: 15 }}>Resultados dos indicadores</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{rows.length} indicador(es) encontrado(s)</Typography>
            </Box>
            <Button variant="contained" size="small" startIcon={<DownloadRoundedIcon />} onClick={() => exportIndicatorsCsv(rows)}>
              Exportar CSV
            </Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Departamento</TableCell>
                  <TableCell>Indicador</TableCell>
                  <TableCell>Meta</TableCell>
                  <TableCell>Resultado</TableCell>
                  <TableCell>Atingimento</TableCell>
                  <TableCell>Falta</TableCell>
                  <TableCell>Status</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((ind) => {
                  const p = calcAchievement(ind);
                  return (
                    <TableRow key={ind.id} hover>
                      <TableCell>
                        <b>{ind.department}</b>
                        {ind.stage ? ` / ${ind.stage}` : ''}
                      </TableCell>
                      <TableCell>{ind.name}</TableCell>
                      <TableCell>{ind.targetLabel || formatValue(ind.target, ind.unit)}</TableCell>
                      <TableCell>{formatValue(ind.actual, ind.unit)}</TableCell>
                      <TableCell>
                        <b>{p === null ? '—' : `${p.toFixed(1)}%`}</b>
                      </TableCell>
                      <TableCell>{p === null ? '—' : `${Math.max(0, 100 - p).toFixed(1)}%`}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={p === null ? 'Qualitativo' : p >= 100 ? 'Meta alcançada' : 'Em atenção'}
                          color={p === null ? 'default' : p >= 100 ? 'success' : 'error'}
                          variant="outlined"
                          sx={{ fontWeight: 700, fontSize: 11 }}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Stack>
  );
};
