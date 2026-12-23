import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Grid,
  LinearProgress,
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
import EmojiEventsRoundedIcon from '@mui/icons-material/EmojiEventsRounded';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';
import { calcAchievement, formatDuration } from '../utils/indicatorMath';
import type { IndividualRankRow, RankingIndividualResponse } from '../types/results';

const MEDALS = ['🥇', '🥈', '🥉'];

const METRIC_META: {
  key: 'queue' | 'surveys' | 'satisfaction' | 'talk';
  title: string;
  desc: string;
  rule: string;
  format: (v: number | null) => string;
}[] = [
  {
    key: 'queue',
    title: 'Menor tempo médio em fila',
    desc: 'Reconhece quem mantém o menor tempo aguardando na fila.',
    rule: 'Menor média de segundos por colaborador.',
    format: (v) => formatDuration(v),
  },
  {
    key: 'surveys',
    title: 'Maior número de pesquisas',
    desc: 'Valoriza quem mais coletou pesquisas de satisfação no período.',
    rule: 'Soma das pesquisas registradas no período.',
    format: (v) => Number(v || 0).toLocaleString('pt-BR'),
  },
  {
    key: 'satisfaction',
    title: 'Maior índice de satisfação',
    desc: 'Destaca quem alcançou o maior percentual médio de satisfação.',
    rule: 'Média dos percentuais de satisfação.',
    format: (v) => (v === null ? '—' : `${v.toFixed(1)}%`),
  },
  {
    key: 'talk',
    title: 'Menor tempo médio falado',
    desc: 'Reconhece objetividade e eficiência no tempo de conversa.',
    rule: 'Menor média de segundos por colaborador.',
    format: (v) => formatDuration(v),
  },
];

export const RankingPage: React.FC = () => {
  const { data } = useResults();
  const [filterDept, setFilterDept] = useState('Todos');
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');
  const [individual, setIndividual] = useState<RankingIndividualResponse | null>(null);

  const departments = data?.departments || [];
  const indicators = data?.indicators || [];

  useEffect(() => {
    let active = true;
    api
      .getRankingIndividual({ department: filterDept, start: filterStart, end: filterEnd })
      .then((res) => {
        if (active) setIndividual(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [filterDept, filterStart, filterEnd, data?.integrations.lastSync]);

  const deptRows = useMemo(() => {
    return departments
      .map((d) => {
        const list = indicators.filter((i) => i.department === d.name);
        const scores = list.map(calcAchievement).filter((v): v is number => v !== null);
        const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
        const ach = scores.filter((v) => v >= 100).length;
        return { name: d.name, list, avg, count: list.length, ach };
      })
      .sort((a, b) => b.avg - a.avg);
  }, [departments, indicators]);

  const top3 = deptRows.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]];
  const podiumPos = [2, 1, 3];

  return (
    <Stack spacing={3}>
      {/* Hall da Performance - Departamentos */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1 }}>
        <Box>
          <Typography variant="h5">Hall da Performance</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Reconhecimento dos departamentos com melhor atingimento médio das metas.
          </Typography>
        </Box>
        <Chip label="RANKING · MOCK LOCAL" size="small" sx={{ bgcolor: '#FFF4DC', color: '#966410', fontWeight: 800, fontSize: 10.5 }} />
      </Box>

      <Card
        sx={{
          p: 3,
          color: '#FFFFFF',
          background: 'linear-gradient(135deg, #102C50 0%, #173E68 65%, #286BA5 100%)',
          borderColor: '#244F7B',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 3 }}>
          <EmojiEventsRoundedIcon sx={{ fontSize: 34, color: '#FFE082' }} />
          <Box>
            <Typography sx={{ fontSize: 14, fontWeight: 800, letterSpacing: '0.8px' }}>
              TOP 3 · DESTAQUES DO PERÍODO
            </Typography>
            <Typography sx={{ fontSize: 11.5, color: '#BCD6ED' }}>
              Classificação por média de atingimento dos indicadores departamentais
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 2, maxWidth: 720, mx: 'auto' }}>
          {podiumOrder.map((item, idx) => {
            if (!item) return null;
            const pos = podiumPos[idx];
            const height = pos === 1 ? 128 : pos === 2 ? 102 : 82;
            const grad =
              pos === 1
                ? 'linear-gradient(180deg, #FFE7A0, #D7A83E)'
                : pos === 2
                  ? 'linear-gradient(180deg, #F0F3F7, #AAB9C8)'
                  : 'linear-gradient(180deg, #F2C49C, #B97C4D)';
            return (
              <Box key={item.name} sx={{ flex: 1, maxWidth: 210, textAlign: 'center' }}>
                <Typography sx={{ fontSize: 30, mb: 0.5 }}>{MEDALS[pos - 1]}</Typography>
                <Typography sx={{ fontWeight: 800, fontSize: 14 }}>{item.name}</Typography>
                <Typography sx={{ fontWeight: 900, fontSize: 24, mt: 0.5 }}>{item.avg.toFixed(1)}%</Typography>
                <Typography sx={{ fontSize: 9, letterSpacing: '1px', color: '#C2D8EB', mb: 1.25 }}>ATINGIMENTO MÉDIO</Typography>
                <Box
                  sx={{
                    height,
                    borderRadius: '12px 12px 0 0',
                    background: grad,
                    color: '#173653',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                  }}
                >
                  <Typography sx={{ fontSize: 26, fontWeight: 900 }}>{pos}º</Typography>
                  <Typography sx={{ fontSize: 10.5, fontWeight: 700 }}>{item.ach} metas alcançadas</Typography>
                </Box>
              </Box>
            );
          })}
        </Box>
      </Card>

      {/* Ranking Individual de Atendimento (EZ Chat Mock) */}
      <Box>
        <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.4px', color: '#246AA7' }}>
          PERFORMANCE INDIVIDUAL · EZ CHAT (MOCK)
        </Typography>
        <Typography variant="h5">Ranking de atendimento por colaborador</Typography>
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          Quatro pódios independentes para reconhecer os destaques do atendimento em cada indicador.
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.25 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4} md={3}>
              <TextField select fullWidth size="small" label="Departamento" value={filterDept} onChange={(e) => setFilterDept(e.target.value)}>
                <MenuItem value="Todos">Todos os departamentos</MenuItem>
                {departments.map((d) => <MenuItem key={d.id} value={d.name}>{d.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={4} md={3}>
              <TextField type="date" fullWidth size="small" label="Data inicial" InputLabelProps={{ shrink: true }} value={filterStart} onChange={(e) => setFilterStart(e.target.value)} />
            </Grid>
            <Grid item xs={6} sm={4} md={3}>
              <TextField type="date" fullWidth size="small" label="Data final" InputLabelProps={{ shrink: true }} value={filterEnd} onChange={(e) => setFilterEnd(e.target.value)} />
            </Grid>
            <Grid item xs={12} md={3}>
              <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: '#EAF4FC', textAlign: 'center' }}>
                <Typography sx={{ fontSize: 20, fontWeight: 900, color: '#102C50' }}>
                  {individual?.peopleCount ?? 0} colaboradores
                </Typography>
                <Typography sx={{ fontSize: 10.5, color: '#246AA7', fontWeight: 700 }}>
                  {individual?.recordsCount ?? 0} atendimentos no período
                </Typography>
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Grid container spacing={2.5}>
        {METRIC_META.map((m) => {
          const rows: IndividualRankRow[] = individual?.rankings[m.key] || [];
          const top = rows.slice(0, 3);
          const ordered = [top[1], top[0], top[2]];
          const posArr = [2, 1, 3];
          return (
            <Grid item xs={12} lg={6} key={m.key}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="h6" sx={{ fontSize: 15 }}>{m.title}</Typography>
                    <Chip size="small" label={`${rows.length} participantes`} sx={{ bgcolor: '#EAF4FC', color: '#173E68', fontWeight: 700 }} />
                  </Box>
                  <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>{m.desc}</Typography>

                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 3,
                      background: 'linear-gradient(135deg, #102C50, #1E5486)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                      gap: 1.5,
                      mb: 2,
                    }}
                  >
                    {ordered.map((person, idx) => {
                      const pos = posArr[idx];
                      return (
                        <Box key={pos} sx={{ flex: 1, textAlign: 'center' }}>
                          <Typography sx={{ fontSize: 22 }}>{person ? MEDALS[pos - 1] : '☆'}</Typography>
                          <Typography sx={{ fontSize: 11.5, fontWeight: 800 }} noWrap>
                            {person ? person.name : 'Aguardando'}
                          </Typography>
                          <Typography sx={{ fontSize: 10, color: '#B7D5ED' }} noWrap>
                            {person ? person.department : '—'}
                          </Typography>
                          <Typography sx={{ fontSize: 15, fontWeight: 900, mt: 0.5 }}>
                            {person ? m.format(person[m.key]) : '—'}
                          </Typography>
                          <Box
                            sx={{
                              mt: 1,
                              py: pos === 1 ? 1.5 : pos === 2 ? 1 : 0.75,
                              borderRadius: '8px 8px 0 0',
                              bgcolor: pos === 1 ? '#F2C94C' : pos === 2 ? '#CBD5E1' : '#D99B66',
                              color: '#102C50',
                              fontWeight: 900,
                              fontSize: 14,
                            }}
                          >
                            {pos}º
                          </Box>
                        </Box>
                      );
                    })}
                  </Box>

                  <Typography sx={{ fontSize: 11, color: 'text.secondary', mb: 1.25 }}>
                    <b>Regra:</b> {m.rule}
                  </Typography>

                  <Stack spacing={0.75} sx={{ maxHeight: 200, overflowY: 'auto' }}>
                    {rows.slice(0, 8).map((r, i) => (
                      <Box
                        key={`${r.name}-${r.department}`}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          p: 1,
                          borderRadius: 1.8,
                          bgcolor: '#F8FAFD',
                          border: '1px solid #EDF1F6',
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                          <Typography sx={{ fontSize: 12, fontWeight: 800, color: '#246AA7', width: 22 }}>
                            {String(i + 1).padStart(2, '0')}
                          </Typography>
                          <Box>
                            <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>{r.name}</Typography>
                            <Typography sx={{ fontSize: 10.5, color: 'text.secondary' }}>
                              {r.department} · {r.records} atend.
                            </Typography>
                          </Box>
                        </Box>
                        <Typography sx={{ fontSize: 13, fontWeight: 900, color: '#102C50' }}>
                          {m.format(r[m.key])}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {/* Classificação Geral dos Departamentos */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontSize: 15, mb: 1.5 }}>Classificação geral dos departamentos</Typography>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Posição</TableCell>
                  <TableCell>Departamento</TableCell>
                  <TableCell>Performance média</TableCell>
                  <TableCell>Metas alcançadas</TableCell>
                  <TableCell>Indicadores</TableCell>
                  <TableCell>Situação</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {deptRows.map((x, i) => (
                  <TableRow key={x.name} hover>
                    <TableCell><b>{i + 1}º {i < 3 ? MEDALS[i] : ''}</b></TableCell>
                    <TableCell><b>{x.name}</b></TableCell>
                    <TableCell sx={{ width: 200 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <LinearProgress variant="determinate" value={Math.min(100, x.avg)} sx={{ flex: 1, height: 7, borderRadius: 99 }} />
                        <b>{x.avg.toFixed(1)}%</b>
                      </Box>
                    </TableCell>
                    <TableCell>{x.ach}</TableCell>
                    <TableCell>{x.count}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={x.avg >= 100 ? 'Meta média alcançada' : 'Em acompanhamento'}
                        color={x.avg >= 100 ? 'success' : 'warning'}
                        variant="outlined"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </Stack>
  );
};
