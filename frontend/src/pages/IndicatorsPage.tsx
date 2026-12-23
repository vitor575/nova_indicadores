import React, { useMemo, useState } from 'react';
import {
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
import { useNavigate } from 'react-router-dom';
import { useResults } from '../context/ResultsContext';
import { MetricCard } from '../components/MetricCard';
import {
  AVAILABLE_YEARS,
  calcAchievement,
  formatValue,
  indicatorPeriodRecords,
} from '../utils/indicatorMath';

export const IndicatorsPage: React.FC = () => {
  const { data } = useResults();
  const navigate = useNavigate();

  const [dept, setDept] = useState('Todos');
  const [status, setStatus] = useState('Todos');
  const [year, setYear] = useState('Todos');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const indicators = data?.indicators || [];
  const departments = data?.departments || [];

  const filtered = useMemo(() => {
    if (startDate && endDate && startDate > endDate) return [];
    return indicators.filter((ind) => {
      if (dept !== 'Todos' && ind.department !== dept) return false;
      const pct = calcAchievement(ind);
      if (status === 'Alcançada' && (pct === null || pct < 100)) return false;
      if (status === 'Abaixo' && (pct === null || pct >= 100)) return false;
      if (status === 'Sem resultado' && pct !== null) return false;
      if (year !== 'Todos' || startDate || endDate) {
        return indicatorPeriodRecords(ind, year, startDate, endDate).length > 0;
      }
      return true;
    });
  }, [indicators, dept, status, year, startDate, endDate]);

  const kpis = useMemo(() => {
    const scores = filtered.map(calcAchievement).filter((v): v is number => v !== null);
    const achieved = scores.filter((v) => v >= 100).length;
    const below = scores.filter((v) => v < 100).length;
    const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
    return { total: filtered.length, achieved, below, avg };
  }, [filtered]);

  const reset = () => {
    setDept('Todos');
    setStatus('Todos');
    setYear('Todos');
    setStartDate('');
    setEndDate('');
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h5">Performance de todos os indicadores</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          Consulte resultados por departamento, situação, ano ou intervalo de datas.
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Box>
              <Typography variant="h6" sx={{ fontSize: 14.5 }}>Filtros de consulta</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                Combine filtros para analisar a evolução dos indicadores no período desejado.
              </Typography>
            </Box>
            <Button variant="outlined" size="small" startIcon={<RestartAltRoundedIcon />} onClick={reset}>
              Limpar filtros
            </Button>
          </Box>
          <Grid container spacing={1.5}>
            <Grid item xs={12} sm={6} md={2.6}>
              <TextField select fullWidth size="small" label="Departamento" value={dept} onChange={(e) => setDept(e.target.value)}>
                <MenuItem value="Todos">Todos os departamentos</MenuItem>
                {departments.map((d) => (
                  <MenuItem key={d.id} value={d.name}>{d.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={6} md={2.4}>
              <TextField select fullWidth size="small" label="Situação" value={status} onChange={(e) => setStatus(e.target.value)}>
                <MenuItem value="Todos">Todas as situações</MenuItem>
                <MenuItem value="Alcançada">Meta alcançada</MenuItem>
                <MenuItem value="Abaixo">Abaixo da meta</MenuItem>
                <MenuItem value="Sem resultado">Sem resultado</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4} md={2}>
              <TextField select fullWidth size="small" label="Ano" value={year} onChange={(e) => setYear(e.target.value)}>
                <MenuItem value="Todos">Todos os anos</MenuItem>
                {AVAILABLE_YEARS.map((y) => (
                  <MenuItem key={y} value={String(y)}>{y}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid item xs={12} sm={4} md={2.5}>
              <TextField type="date" fullWidth size="small" label="Data de início" InputLabelProps={{ shrink: true }} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </Grid>
            <Grid item xs={12} sm={4} md={2.5}>
              <TextField type="date" fullWidth size="small" label="Data de fim" InputLabelProps={{ shrink: true }} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </Grid>
          </Grid>
          {startDate && endDate && startDate > endDate && (
            <Typography sx={{ color: 'error.main', fontSize: 12, mt: 1.5 }}>
              A data inicial não pode ser posterior à data final.
            </Typography>
          )}
        </CardContent>
      </Card>

      <Grid container spacing={2}>
        <Grid item xs={6} md={3}>
          <MetricCard title="Indicadores monitorados" value={kpis.total} note="Recorte filtrado" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Metas alcançadas" value={kpis.achieved} note="Atingimento ≥ 100%" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Em atenção" value={kpis.below} note="Abaixo da meta estabelecida" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Atingimento médio" value={`${kpis.avg.toFixed(1)}%`} note="Média dos calculáveis" />
        </Grid>
      </Grid>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Mapa geral de performance por indicador</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
            Clique em qualquer cartão para abrir o departamento e atualizar resultados ou planos de ação.
          </Typography>

          <Grid container spacing={2}>
            {filtered.map((ind) => {
              const pct = calcAchievement(ind);
              const below = pct !== null && pct < 100;
              const records = indicatorPeriodRecords(ind, year, startDate, endDate).length;
              return (
                <Grid item xs={12} sm={6} lg={4} key={ind.id}>
                  <Card
                    onClick={() =>
                      navigate(
                        ind.stage
                          ? `/departamento/${encodeURIComponent(ind.department)}/${encodeURIComponent(ind.stage)}`
                          : `/departamento/${encodeURIComponent(ind.department)}`
                      )
                    }
                    sx={{
                      p: 2.25,
                      height: '100%',
                      cursor: 'pointer',
                      color: '#FFFFFF',
                      background: below
                        ? 'linear-gradient(150deg, #4B1D24 0%, #7C2D36 62%, #A63C47 100%)'
                        : 'linear-gradient(150deg, #102C50 0%, #173E68 68%, #225F96 100%)',
                      borderColor: below ? '#C94B54' : '#244F7B',
                      transition: 'transform 0.15s ease',
                      '&:hover': { transform: 'translateY(-2px)' },
                    }}
                  >
                    <Typography sx={{ fontSize: 10, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#A9D5F8', fontWeight: 700, mb: 0.75 }}>
                      {ind.department}{ind.stage ? ` · ${ind.stage}` : ''}
                    </Typography>
                    <Typography sx={{ fontSize: 14, fontWeight: 700, minHeight: 40, lineHeight: 1.35 }}>
                      {ind.name}
                    </Typography>
                    <Typography sx={{ fontSize: 24, fontWeight: 800, my: 1 }}>
                      {formatValue(ind.actual, ind.unit)}
                    </Typography>
                    <Typography sx={{ fontSize: 11.5, color: '#D2E5F6' }}>
                      Meta: <b>{ind.targetLabel || formatValue(ind.target, ind.unit)}</b>
                    </Typography>
                    <Typography sx={{ fontSize: 11.5, color: '#D2E5F6', mb: 1 }}>
                      Atingimento: <b>{pct === null ? 'Qualitativo / Aguardando' : `${pct.toFixed(1)}%`}</b>
                    </Typography>
                    <LinearProgress
                      variant="determinate"
                      value={pct === null ? 0 : Math.min(100, pct)}
                      sx={{
                        height: 7,
                        borderRadius: 99,
                        bgcolor: 'rgba(255,255,255,0.22)',
                        mb: 1,
                        '& .MuiLinearProgress-bar': {
                          borderRadius: 99,
                          background: 'linear-gradient(90deg, #5DB5F5, #A6DCFF)',
                        },
                      }}
                    />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography sx={{ fontSize: 10.5, color: '#D2E5F6' }}>{records} registro(s) no período</Typography>
                      <Chip
                        size="small"
                        label={pct === null ? 'Qualitativo' : pct >= 100 ? 'Meta alcançada' : 'Em atenção'}
                        sx={{
                          height: 20,
                          fontSize: 10,
                          fontWeight: 800,
                          bgcolor: 'rgba(255,255,255,0.18)',
                          color: '#FFFFFF',
                        }}
                      />
                    </Box>
                  </Card>
                </Grid>
              );
            })}
            {filtered.length === 0 && (
              <Grid item xs={12}>
                <Box sx={{ p: 4, textAlign: 'center', border: '1px dashed #CBD6E2', borderRadius: 3, color: 'text.secondary' }}>
                  Nenhum indicador encontrado com os filtros selecionados.
                </Box>
              </Grid>
            )}
          </Grid>
        </CardContent>
      </Card>
    </Stack>
  );
};
