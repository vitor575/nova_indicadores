import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControlLabel,
  Grid,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';
import { MetricCard } from '../components/MetricCard';

export const IntegrationsPage: React.FC = () => {
  const { data, syncing, syncIleva, syncMock, applyPayload, notify } = useResults();
  const integ = data?.integrations;
  const ileva = integ?.ileva;
  const summary = ileva?.summary;
  const regions = ileva?.regions || [];
  const adjustments = data?.manualAdjustments || [];

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const [dateFrom, setDateFrom] = useState(summary?.period?.from || thirtyDaysAgo);
  const [dateTo, setDateTo] = useState(summary?.period?.to || today);
  const [applyToIndicators, setApplyToIndicators] = useState(true);

  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [department, setDepartment] = useState('');
  const [reason, setReason] = useState('');

  const handleAddAdj = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !value.trim()) return notify('Informe o indicador e o valor manual.', 'warning');
    try {
      const payload = await api.saveManualAdjustment({
        name: name.trim(),
        value: value.trim(),
        department: department.trim() || 'Geral',
        reason: reason.trim(),
      });
      applyPayload(payload, 'Ajuste manual registrado e auditado!');
      setName('');
      setValue('');
      setDepartment('');
      setReason('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar ajuste.', 'error');
    }
  };

  const handleDeleteAdj = async (id: number) => {
    try {
      const payload = await api.deleteManualAdjustment(id);
      applyPayload(payload, 'Ajuste manual removido.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover ajuste.', 'error');
    }
  };

  const ilevaConnected = ileva?.status === 'connected';

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Central de Integrações · Ileva SGA & EZ Chat</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Integração real ativa com <b>Ileva SGA</b> (usuário dedicado <code>{ileva?.username || 'nova.results'}</code>) e cache de token 24h.
          </Typography>
        </Box>
        <Chip
          icon={ilevaConnected ? <CheckCircleRoundedIcon /> : undefined}
          label={ilevaConnected ? 'ILEVA SGA CONECTADO (REAL)' : 'ILEVA CONFIGURADO'}
          color={ilevaConnected ? 'success' : 'warning'}
          sx={{ fontWeight: 800 }}
        />
      </Box>

      {/* Painel de Sincronização Real do Ileva */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
            <Box>
              <Typography variant="h6" sx={{ fontSize: 15 }}>Sincronização Real — API Ileva SGA</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                Base: <code>{ileva?.baseUrl}</code> · Última sincronização: <b>{ileva?.lastSync || 'Ainda não sincronizado'}</b>
              </Typography>
            </Box>
          </Box>

          <Grid container spacing={1.5} alignItems="center">
            <Grid item xs={6} sm={3} md={2.5}>
              <TextField
                type="date"
                label="Leads de"
                size="small"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </Grid>
            <Grid item xs={6} sm={3} md={2.5}>
              <TextField
                type="date"
                label="Leads até"
                size="small"
                fullWidth
                InputLabelProps={{ shrink: true }}
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={4}>
              <FormControlLabel
                control={<Checkbox size="small" checked={applyToIndicators} onChange={(e) => setApplyToIndicators(e.target.checked)} />}
                label={<Typography sx={{ fontSize: 12 }}>Atualizar indicador "% de leads arquivados" (Cadastro)</Typography>}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <Button
                variant="contained"
                fullWidth
                startIcon={<SyncRoundedIcon />}
                disabled={syncing}
                onClick={() => void syncIleva({ dateFrom, dateTo, applyToIndicators })}
              >
                {syncing ? 'Sincronizando Ileva...' : 'Sincronizar Ileva SGA'}
              </Button>
            </Grid>
          </Grid>

          {summary && (
            <Box sx={{ mt: 2.5 }}>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={4} lg={2}>
                  <MetricCard title="Leads no período" value={summary.leadsPeriodoTotal.toLocaleString('pt-BR')} note={`${summary.period.from} a ${summary.period.to}`} />
                </Grid>
                <Grid item xs={6} sm={4} lg={2}>
                  <MetricCard title="Leads Ativados" value={summary.leadsAtivados.toLocaleString('pt-BR')} note={`Conversão: ${summary.taxaConversao}%`} />
                </Grid>
                <Grid item xs={6} sm={4} lg={2}>
                  <MetricCard title="Leads Arquivados" value={summary.leadsArquivados.toLocaleString('pt-BR')} note={`${summary.pctArquivados}% do período`} />
                </Grid>
                <Grid item xs={6} sm={4} lg={2}>
                  <MetricCard title="Eventos / Sinistros" value={summary.eventos.toLocaleString('pt-BR')} note="Total na base Ileva" />
                </Grid>
                <Grid item xs={6} sm={4} lg={2}>
                  <MetricCard title="Associados" value={summary.associados.toLocaleString('pt-BR')} note={`${summary.veiculos.toLocaleString('pt-BR')} veículos`} />
                </Grid>
                <Grid item xs={6} sm={4} lg={2}>
                  <MetricCard title="Regionais" value={summary.regionais} note={`${summary.equipes} equipes · ${summary.consultores.toLocaleString('pt-BR')} cons.`} />
                </Grid>
              </Grid>
            </Box>
          )}
        </CardContent>
      </Card>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box>
                  <Typography variant="h6" sx={{ fontSize: 15 }}>Endpoints Ileva SGA</Typography>
                  <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
                    Token protegido em <code>config/.env</code> e cacheado por 24h no servidor.
                  </Typography>
                </Box>
                <Chip label={ilevaConnected ? 'REAL ATIVO' : 'CONFIGURADO'} color={ilevaConnected ? 'success' : 'warning'} size="small" sx={{ fontWeight: 800 }} />
              </Box>
              <Stack spacing={1}>
                {(ileva?.resources || []).map((r) => (
                  <Box key={r.name} sx={{ p: 1.25, borderRadius: 2, bgcolor: '#F8FAFD', border: '1px solid #EDF1F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Box>
                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{r.name}</Typography>
                      <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                        <code>{r.endpoint}</code> · <b>{r.records.toLocaleString('pt-BR')}</b> registro(s)
                      </Typography>
                    </Box>
                    <Chip label={r.status} size="small" color={r.status.includes('Real') ? 'success' : 'default'} variant="outlined" />
                  </Box>
                ))}
              </Stack>

              {regions.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  <Typography sx={{ fontSize: 11.5, fontWeight: 800, color: '#64748B', mb: 1 }}>
                    REGIONAIS SINCRONIZADAS DO ILEVA ({regions.length})
                  </Typography>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ maxHeight: 150, overflowY: 'auto' }}>
                    {regions.map((reg) => (
                      <Chip key={reg.cod} label={reg.nome} size="small" variant="outlined" sx={{ fontSize: 10.5 }} />
                    ))}
                  </Stack>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Box>
                  <Typography variant="h6" sx={{ fontSize: 15 }}>API EZ Chat (Service Pulse & Ranking)</Typography>
                  <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>{integ?.ezchat.baseUrl}</Typography>
                </Box>
                <Chip label="MOCK LOCAL" color="warning" size="small" sx={{ fontWeight: 800 }} />
              </Box>
              <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
                O módulo de atendimento (Service Pulse e Ranking Individual) permanece em modo Mock até configurarmos a chave <code>EZCHAT_API_KEY</code>.
              </Alert>
              <Box sx={{ p: 2, borderRadius: 2.5, bgcolor: '#EAF4FC', border: '1px solid #D4E6F6', mb: 2 }}>
                <Typography sx={{ fontSize: 11, color: '#246AA7', fontWeight: 800 }}>ATENDIMENTOS SIMULADOS EM BANCO</Typography>
                <Typography sx={{ fontSize: 28, fontWeight: 900, color: '#102C50' }}>
                  {(integ?.ezchat.ticketsSynced || 0).toLocaleString('pt-BR')}
                </Typography>
                <Button variant="outlined" size="small" startIcon={<SyncRoundedIcon />} disabled={syncing} onClick={() => void syncMock()} sx={{ mt: 1 }}>
                  Simular +15 atendimentos EZ Chat
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Ajustes Manuais */}
      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Ajustes manuais gerenciais</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
            Registre ajustes manuais separados dos dados sincronizados — persistidos em SQLite com trilha de auditoria.
          </Typography>
          <Box component="form" onSubmit={handleAddAdj} sx={{ mb: 2.5 }}>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6} md={3}>
                <TextField label="Indicador / informação" size="small" fullWidth value={name} onChange={(e) => setName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={2}>
                <TextField label="Valor manual" size="small" fullWidth value={value} onChange={(e) => setValue(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField label="Departamento / regional" size="small" fullWidth value={department} onChange={(e) => setDepartment(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6} md={4}>
                <TextField label="Justificativa" size="small" fullWidth value={reason} onChange={(e) => setReason(e.target.value)} />
              </Grid>
            </Grid>
            <Button type="submit" variant="contained" sx={{ mt: 1.5 }}>Salvar ajuste manual</Button>
          </Box>

          <Stack spacing={1}>
            {adjustments.map((adj) => (
              <Box key={adj.id} sx={{ p: 1.5, borderRadius: 2, border: '1px solid #EDF1F6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                  <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{adj.name} — {adj.value}</Typography>
                  <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
                    {adj.department} · {adj.reason || 'Sem justificativa'} · Por {adj.createdBy} em {adj.updatedAt}
                  </Typography>
                </Box>
                <IconButton size="small" color="error" onClick={() => void handleDeleteAdj(adj.id)}>
                  <DeleteOutlineRoundedIcon fontSize="small" />
                </IconButton>
              </Box>
            ))}
            {adjustments.length === 0 && (
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Nenhum ajuste manual cadastrado.</Typography>
            )}
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
};
