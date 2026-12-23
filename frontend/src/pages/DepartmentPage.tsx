import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  LinearProgress,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import PlaylistAddCheckRoundedIcon from '@mui/icons-material/PlaylistAddCheckRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNavigate, useParams } from 'react-router-dom';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';
import { MetricCard } from '../components/MetricCard';
import {
  AVAILABLE_YEARS,
  calcAchievement,
  formatValue,
  MONTH_FULL,
  MONTH_LABELS,
  suggestedActionPlan,
} from '../utils/indicatorMath';
import type { Indicator } from '../types/results';

export const DepartmentPage: React.FC = () => {
  const { deptName, stageName } = useParams();
  const navigate = useNavigate();
  const { data, applyPayload, notify } = useResults();

  const currentDept = decodeURIComponent(deptName || 'Recebíveis');
  const deptObj = (data?.departments || []).find((d) => d.name === currentDept);
  const stages = deptObj?.hasStages ? deptObj.stages : [];
  const currentStage = stages.length ? decodeURIComponent(stageName || stages[0]) : null;

  const [historyYears, setHistoryYears] = useState<Record<number, number>>({});
  const [editInd, setEditInd] = useState<Indicator | null>(null);
  const [formActual, setFormActual] = useState('');
  const [formTarget, setFormTarget] = useState('');
  const [formDirection, setFormDirection] = useState('higher');
  const [formYear, setFormYear] = useState(2026);
  const [formMonth, setFormMonth] = useState(11);
  const [saving, setSaving] = useState(false);

  // Action plan modal
  const [planInd, setPlanInd] = useState<Indicator | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planOwner, setPlanOwner] = useState('Liderança do departamento');
  const [planDueDate, setPlanDueDate] = useState('');
  const [planStatus, setPlanStatus] = useState('Em andamento');
  const [planEvidence, setPlanEvidence] = useState('');

  // Oficina aging modal
  const [oficinaOpen, setOficinaOpen] = useState(false);
  const [ofUp30, setOfUp30] = useState(18);
  const [ofMid, setOfMid] = useState(15);
  const [ofOver, setOfOver] = useState(9);
  const [ofNotes, setOfNotes] = useState('');

  const list = useMemo(() => {
    return (data?.indicators || []).filter(
      (i) => i.department === currentDept && (currentStage ? i.stage === currentStage : !i.stage)
    );
  }, [data, currentDept, currentStage]);

  const scored = list.map(calcAchievement).filter((v): v is number => v !== null);
  const avg = scored.length ? scored.reduce((a, b) => a + b, 0) / scored.length : null;
  const achievedCount = scored.filter((v) => v >= 100).length;

  const areaMonthlySeries = useMemo(() => {
    return MONTH_LABELS.map((label, m) => {
      const vals = list
        .filter((i) => i.direction !== 'qualitative')
        .map((i) => {
          const v = i.historyByYear?.['2026']?.[m];
          if (v === null || v === undefined) return null;
          return calcAchievement({ direction: i.direction, actual: v, target: i.target });
        })
        .filter((x): x is number => x !== null);
      return {
        month: label,
        atingimento: vals.length ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null,
      };
    });
  }, [list]);

  const openEdit = (ind: Indicator) => {
    setEditInd(ind);
    setFormActual(ind.actual !== null && ind.actual !== undefined ? String(ind.actual) : '');
    setFormTarget(ind.target !== null && ind.target !== undefined ? String(ind.target) : '');
    setFormDirection(ind.direction);
    setFormYear(historyYears[ind.id] || 2026);
    setFormMonth(11);
  };

  const handleSaveResult = async () => {
    if (!editInd) return;
    setSaving(true);
    try {
      const payload = await api.saveIndicatorResult({
        indicatorId: editInd.id,
        actual: formDirection === 'qualitative' ? formActual : Number(formActual),
        target: formDirection === 'qualitative' ? null : Number(formTarget),
        direction: formDirection,
        year: formYear,
        month: formMonth,
      });
      applyPayload(payload, `Resultado de "${editInd.name}" atualizado!`);
      setEditInd(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar resultado.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openPlanModal = (ind: Indicator) => {
    setPlanInd(ind);
    setPlanTitle(`Plano de ação — ${ind.name}`);
    setPlanDesc(suggestedActionPlan(ind, calcAchievement(ind)));
    setPlanOwner(`Liderança de ${ind.department}`);
    setPlanDueDate('2026-12-30');
    setPlanStatus('Em andamento');
    setPlanEvidence('');
  };

  const handleSavePlan = async () => {
    if (!planInd || !planTitle.trim()) return;
    try {
      const payload = await api.saveActionPlan({
        indicatorId: planInd.id,
        title: planTitle.trim(),
        description: planDesc.trim(),
        owner: planOwner.trim(),
        dueDate: planDueDate,
        status: planStatus,
        evidence: planEvidence.trim(),
      });
      applyPayload(payload, 'Plano de ação salvo com sucesso!');
      setPlanInd(null);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar plano de ação.', 'error');
    }
  };

  const handleDeletePlan = async (id: number) => {
    try {
      const payload = await api.deleteActionPlan(id);
      applyPayload(payload, 'Plano de ação removido.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover plano.', 'error');
    }
  };

  const openOficinaModal = () => {
    const ag = data?.oficinaAging;
    setOfUp30(ag?.upTo30 ?? 18);
    setOfMid(ag?.from30To40 ?? 15);
    setOfOver(ag?.over40 ?? 9);
    setOfNotes(ag?.notes ?? '');
    setOficinaOpen(true);
  };

  const handleSaveOficina = async () => {
    try {
      const payload = await api.saveOficinaAging({
        upTo30: Number(ofUp30),
        from30To40: Number(ofMid),
        over40: Number(ofOver),
        notes: ofNotes,
      });
      applyPayload(payload, 'Painel de Oficina atualizado!');
      setOficinaOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar aging de oficina.', 'error');
    }
  };

  const ag = data?.oficinaAging || { total: 42, upTo30: 18, from30To40: 15, over40: 9, notes: '' };
  const agTotal = Math.max(1, ag.total);

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">
            {currentDept}
            {currentStage ? ` · ${currentStage}` : ''}
          </Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Indicadores, metas, atingimento, histórico mensal (2025–2037) e planos de ação.
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          startIcon={<DescriptionRoundedIcon />}
          onClick={() => navigate(`/documentos?dept=${encodeURIComponent(currentStage || currentDept)}`)}
        >
          Documento Operacional
        </Button>
      </Box>

      {/* Sub-abas de Sinistro */}
      {stages.length > 0 && (
        <Card sx={{ px: 1 }}>
          <Tabs
            value={currentStage || stages[0]}
            onChange={(_, val) => navigate(`/departamento/${encodeURIComponent(currentDept)}/${encodeURIComponent(val)}`)}
            variant="scrollable"
            scrollButtons="auto"
          >
            {stages.map((st, idx) => (
              <Tab key={st} value={st} label={`${idx + 1}. ${st}`} sx={{ fontWeight: 700, fontSize: 12.5 }} />
            ))}
          </Tabs>
        </Card>
      )}

      {/* Painel dedicado: Etapa em Oficina */}
      {currentDept === 'Sinistro' && currentStage === 'Etapa em Oficina' && (
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
              <Box>
                <Typography variant="h6" sx={{ fontSize: 15 }}>Acompanhamento de veículos · Oficina</Typography>
                <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                  Distribuição por tempo de permanência em oficina (Aging).
                </Typography>
              </Box>
              <Button variant="outlined" size="small" startIcon={<EditRoundedIcon />} onClick={openOficinaModal}>
                Atualizar quantidades
              </Button>
            </Box>
            <Grid container spacing={2} sx={{ mb: 2.5 }}>
              <Grid item xs={6} md={3}>
                <MetricCard title="Veículos em Oficina" value={ag.total} note="Total em acompanhamento" />
              </Grid>
              <Grid item xs={6} md={3}>
                <MetricCard title="Até 30 dias" value={ag.upTo30} note={`${((ag.upTo30 / agTotal) * 100).toFixed(1)}% do total`} />
              </Grid>
              <Grid item xs={6} md={3}>
                <MetricCard title="De 30 a 40 dias" value={ag.from30To40} note={`${((ag.from30To40 / agTotal) * 100).toFixed(1)}% do total`} />
              </Grid>
              <Grid item xs={6} md={3}>
                <MetricCard title="Acima de 40 dias" value={ag.over40} note={`${((ag.over40 / agTotal) * 100).toFixed(1)}% · prioridade`} />
              </Grid>
            </Grid>
            <Stack spacing={1.25}>
              {[
                { label: 'Até 30 dias', val: ag.upTo30, color: '#246AA7' },
                { label: 'De 30 a 40 dias', val: ag.from30To40, color: '#C88718' },
                { label: 'Acima de 40 dias', val: ag.over40, color: '#C94B54' },
              ].map((row) => (
                <Box key={row.label} sx={{ display: 'grid', gridTemplateColumns: '140px 1fr 40px', alignItems: 'center', gap: 1.5 }}>
                  <Typography sx={{ fontSize: 12.5, fontWeight: 600 }}>{row.label}</Typography>
                  <LinearProgress
                    variant="determinate"
                    value={(row.val / agTotal) * 100}
                    sx={{ height: 10, borderRadius: 99, bgcolor: '#E8EEF5', '& .MuiLinearProgress-bar': { bgcolor: row.color, borderRadius: 99 } }}
                  />
                  <Typography sx={{ fontSize: 13, fontWeight: 800, textAlign: 'right' }}>{row.val}</Typography>
                </Box>
              ))}
            </Stack>
            {ag.notes && (
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: 2 }}>
                <b>Atenção gerencial:</b> {ag.notes}
              </Typography>
            )}
          </CardContent>
        </Card>
      )}

      {/* KPIs do departamento */}
      <Grid container spacing={2}>
        <Grid item xs={6} md={3}>
          <MetricCard title="Indicadores nesta área" value={list.length} note="Métricas cadastradas" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Com resultado" value={list.filter((i) => i.actual !== null && i.actual !== '').length} note="Resultados lançados" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Atingimento médio" value={avg === null ? '—' : `${avg.toFixed(1)}%`} note="Média dos calculáveis" />
        </Grid>
        <Grid item xs={6} md={3}>
          <MetricCard title="Metas alcançadas" value={scored.length ? `${achievedCount}/${scored.length}` : '—'} note="Atingimento ≥ 100%" />
        </Grid>
      </Grid>

      {/* Grid de cartões de indicadores */}
      <Grid container spacing={2.5}>
        {list.map((ind) => {
          const pct = calcAchievement(ind);
          const below = pct !== null && pct < 100;
          const selYear = historyYears[ind.id] || 2026;
          const yrArr = ind.historyByYear?.[String(selYear)] || Array(12).fill(null);
          const chartData = MONTH_LABELS.map((m, idx) => ({ month: m, value: yrArr[idx] }));
          const filledMonths = yrArr.filter((v) => v !== null && v !== undefined).length;

          return (
            <Grid item xs={12} lg={6} key={ind.id}>
              <Card
                sx={{
                  p: 2.5,
                  color: '#FFFFFF',
                  background: below
                    ? 'linear-gradient(150deg, #4B1D24 0%, #7C2D36 62%, #A63C47 100%)'
                    : 'linear-gradient(150deg, #102C50 0%, #173E68 68%, #225F96 100%)',
                  borderColor: below ? '#C94B54' : '#244F7B',
                }}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                  <Box>
                    <Typography sx={{ fontSize: 15, fontWeight: 800, lineHeight: 1.3 }}>{ind.name}</Typography>
                    <Typography sx={{ fontSize: 11.5, color: '#C4D9EC', mt: 0.4 }}>
                      Meta: <b>{ind.targetLabel || formatValue(ind.target, ind.unit)}</b> ·{' '}
                      {ind.direction === 'lower'
                        ? 'quanto menor, melhor'
                        : ind.direction === 'higher'
                          ? 'quanto maior, melhor'
                          : 'qualitativo'}
                    </Typography>
                  </Box>
                  <Chip
                    size="small"
                    label={pct === null ? 'Qualitativo' : pct >= 100 ? 'Meta alcançada' : 'Em atenção'}
                    sx={{ bgcolor: 'rgba(255,255,255,0.18)', color: '#FFFFFF', fontWeight: 800, fontSize: 10.5 }}
                  />
                </Box>

                <Typography sx={{ fontSize: 28, fontWeight: 900, my: 1 }}>
                  {formatValue(ind.actual, ind.unit)}
                </Typography>

                <Typography sx={{ fontSize: 11.5, color: '#D2E5F6', mb: 0.75 }}>
                  Atingimento: <b>{pct === null ? 'Aguardando / Qualitativo' : `${pct.toFixed(1)}% da meta`}</b>
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={pct === null ? 0 : Math.min(100, pct)}
                  sx={{
                    height: 7,
                    borderRadius: 99,
                    bgcolor: 'rgba(255,255,255,0.22)',
                    mb: 1.5,
                    '& .MuiLinearProgress-bar': { borderRadius: 99, background: 'linear-gradient(90deg, #5DB5F5, #A6DCFF)' },
                  }}
                />

                {/* Feedback automático + planos registrados */}
                <Box sx={{ p: 1.5, borderRadius: 2.2, bgcolor: 'rgba(255,255,255,0.09)', border: '1px solid rgba(255,255,255,0.16)', mb: 1.75 }}>
                  <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.8px', color: '#A9D5F8', mb: 0.5 }}>
                    FEEDBACK GERENCIAL & PLANO DE AÇÃO
                  </Typography>
                  <Typography sx={{ fontSize: 11.5, lineHeight: 1.5, color: '#E8F4FD' }}>
                    {suggestedActionPlan(ind, pct)}
                  </Typography>
                  {ind.actionPlans.length > 0 && (
                    <Stack spacing={0.75} sx={{ mt: 1.25 }}>
                      {ind.actionPlans.map((p) => (
                        <Box
                          key={p.id}
                          sx={{
                            p: 1,
                            borderRadius: 1.8,
                            bgcolor: 'rgba(0,0,0,0.22)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 1,
                          }}
                        >
                          <Box>
                            <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: '#FFFFFF' }}>{p.title}</Typography>
                            <Typography sx={{ fontSize: 10.5, color: '#CBE4F9' }}>
                              {p.owner} · Prazo: {p.dueDate || '—'} · <b>{p.status}</b>
                            </Typography>
                          </Box>
                          <IconButton size="small" onClick={() => void handleDeletePlan(p.id)} sx={{ color: '#FFD2D6' }}>
                            <DeleteOutlineRoundedIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      ))}
                    </Stack>
                  )}
                </Box>

                {/* Histórico mensal */}
                {ind.direction !== 'qualitative' && (
                  <Box sx={{ p: 1.5, borderRadius: 2.2, bgcolor: '#FFFFFF', color: '#172B42', mb: 1.75 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Box>
                        <Typography sx={{ fontSize: 12, fontWeight: 800 }}>Histórico mensal · Valores realizados</Typography>
                        <Typography sx={{ fontSize: 10.5, color: '#64748B' }}>{filledMonths} de 12 meses registrados</Typography>
                      </Box>
                      <TextField
                        select
                        size="small"
                        value={selYear}
                        onChange={(e) => setHistoryYears((prev) => ({ ...prev, [ind.id]: Number(e.target.value) }))}
                        sx={{ width: 92 }}
                      >
                        {AVAILABLE_YEARS.map((y) => (
                          <MenuItem key={y} value={y}>{y}</MenuItem>
                        ))}
                      </TextField>
                    </Box>
                    <Box sx={{ height: 145 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E8EEF4" />
                          <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#64748B' }} />
                          <YAxis tick={{ fontSize: 10, fill: '#64748B' }} width={44} />
                          <RechartsTooltip />
                          <Line type="monotone" dataKey="value" stroke="#246AA7" strokeWidth={2.5} dot={{ r: 3 }} connectNulls />
                        </LineChart>
                      </ResponsiveContainer>
                    </Box>
                  </Box>
                )}

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<EditRoundedIcon />}
                    onClick={() => openEdit(ind)}
                    sx={{ bgcolor: '#FFFFFF', color: '#102C50', '&:hover': { bgcolor: '#EAF4FC' } }}
                  >
                    Atualizar resultado
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<PlaylistAddCheckRoundedIcon />}
                    onClick={() => openPlanModal(ind)}
                    sx={{ borderColor: 'rgba(255,255,255,0.45)', color: '#FFFFFF' }}
                  >
                    Registrar plano de ação
                  </Button>
                </Stack>
              </Card>
            </Grid>
          );
        })}
        {list.length === 0 && (
          <Grid item xs={12}>
            <Card sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>
              Nenhum indicador cadastrado nesta área. Cadastre novos indicadores na aba <b>Configurações</b>.
            </Card>
          </Grid>
        )}
      </Grid>

      {/* Evolução consolidada da área */}
      {list.length > 0 && (
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Histórico mensal de atingimento da área (2026)</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
              Média percentual de atingimento das metas de janeiro a dezembro.
            </Typography>
            <Box sx={{ height: 240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={areaMonthlySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E8EEF4" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} unit="%" />
                  <RechartsTooltip />
                  <Line type="monotone" dataKey="atingimento" name="Atingimento (%)" stroke="#246AA7" strokeWidth={3} dot={{ r: 4 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Modal: Atualizar resultado */}
      <Dialog open={Boolean(editInd)} onClose={() => setEditInd(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Atualizar indicador</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 2 }}>{editInd?.name}</Typography>
          <Stack spacing={2}>
            <TextField
              label="Resultado apurado"
              type={formDirection === 'qualitative' ? 'text' : 'number'}
              value={formActual}
              onChange={(e) => setFormActual(e.target.value)}
              fullWidth
              size="small"
            />
            {formDirection !== 'qualitative' && (
              <TextField
                label="Meta"
                type="number"
                value={formTarget}
                onChange={(e) => setFormTarget(e.target.value)}
                fullWidth
                size="small"
              />
            )}
            <TextField select label="Direção da meta" value={formDirection} onChange={(e) => setFormDirection(e.target.value)} fullWidth size="small">
              <MenuItem value="higher">Quanto maior, melhor</MenuItem>
              <MenuItem value="lower">Quanto menor, melhor</MenuItem>
              <MenuItem value="qualitative">Qualitativo</MenuItem>
            </TextField>
            <Grid container spacing={1.5}>
              <Grid item xs={6}>
                <TextField select label="Ano" value={formYear} onChange={(e) => setFormYear(Number(e.target.value))} fullWidth size="small">
                  {AVAILABLE_YEARS.map((y) => (
                    <MenuItem key={y} value={y}>{y}</MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={6}>
                <TextField select label="Mês" value={formMonth} onChange={(e) => setFormMonth(Number(e.target.value))} fullWidth size="small">
                  {MONTH_FULL.map((m, idx) => (
                    <MenuItem key={m} value={idx}>{m}</MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEditInd(null)}>Cancelar</Button>
          <Button variant="contained" disabled={saving} onClick={() => void handleSaveResult()}>
            {saving ? 'Salvando...' : 'Salvar resultado'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Modal: Plano de ação */}
      <Dialog open={Boolean(planInd)} onClose={() => setPlanInd(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Registrar plano de ação</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Título do plano" value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} fullWidth size="small" />
            <TextField label="Descrição / Ações corretivas" value={planDesc} onChange={(e) => setPlanDesc(e.target.value)} fullWidth multiline rows={3} size="small" />
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField label="Responsável" value={planOwner} onChange={(e) => setPlanOwner(e.target.value)} fullWidth size="small" />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField type="date" label="Prazo" InputLabelProps={{ shrink: true }} value={planDueDate} onChange={(e) => setPlanDueDate(e.target.value)} fullWidth size="small" />
              </Grid>
            </Grid>
            <TextField select label="Status" value={planStatus} onChange={(e) => setPlanStatus(e.target.value)} fullWidth size="small">
              <MenuItem value="Pendente">Pendente</MenuItem>
              <MenuItem value="Em andamento">Em andamento</MenuItem>
              <MenuItem value="Concluído">Concluído</MenuItem>
            </TextField>
            <TextField label="Evidência / Observação" value={planEvidence} onChange={(e) => setPlanEvidence(e.target.value)} fullWidth size="small" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPlanInd(null)}>Cancelar</Button>
          <Button variant="contained" onClick={() => void handleSavePlan()}>Salvar plano</Button>
        </DialogActions>
      </Dialog>

      {/* Modal: Aging de Oficina */}
      <Dialog open={oficinaOpen} onClose={() => setOficinaOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>Atualizar veículos em oficina</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Até 30 dias" type="number" value={ofUp30} onChange={(e) => setOfUp30(Number(e.target.value))} fullWidth size="small" />
            <TextField label="De 30 a 40 dias" type="number" value={ofMid} onChange={(e) => setOfMid(Number(e.target.value))} fullWidth size="small" />
            <TextField label="Acima de 40 dias" type="number" value={ofOver} onChange={(e) => setOfOver(Number(e.target.value))} fullWidth size="small" />
            <TextField label="Observação gerencial" value={ofNotes} onChange={(e) => setOfNotes(e.target.value)} fullWidth multiline rows={2} size="small" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOficinaOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => void handleSaveOficina()}>Salvar</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};
