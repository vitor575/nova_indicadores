import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';
import { formatValue } from '../utils/indicatorMath';

const SIN_STAGES = ['Comunicado', 'Regulagem', 'Sindicância', 'Compras', 'Etapa em Oficina'];

export const SettingsPage: React.FC = () => {
  const { data, applyPayload, notify } = useResults();
  const departments = data?.departments || [];
  const indicators = data?.indicators || [];

  const [newDept, setNewDept] = useState('');
  const [indDept, setIndDept] = useState('Recebíveis');
  const [indName, setIndName] = useState('');
  const [indUnit, setIndUnit] = useState('%');
  const [indTarget, setIndTarget] = useState('');
  const [indDir, setIndDir] = useState('higher');

  const deptOptions = [...departments.filter((d) => !d.hasStages).map((d) => d.name), ...SIN_STAGES];
  const customCount = departments.filter((d) => !d.isDefault).length;

  const handleAddDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDept.trim()) return notify('Informe o nome do departamento.', 'warning');
    try {
      const payload = await api.addDepartment(newDept.trim());
      applyPayload(payload, `Departamento "${newDept.trim()}" adicionado!`);
      setNewDept('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao criar departamento.', 'error');
    }
  };

  const handleAddIndicator = async (e: React.FormEvent) => {
    e.preventDefault();
    const numTarget = Number(indTarget);
    if (!indName.trim() || (indDir !== 'qualitative' && (!Number.isFinite(numTarget) || numTarget < 0))) {
      return notify('Preencha nome e meta válida.', 'warning');
    }
    try {
      const payload = await api.addIndicator({
        department: indDept,
        name: indName.trim(),
        unit: indUnit,
        target: indDir === 'qualitative' ? null : numTarget,
        targetLabel: indDir === 'qualitative' ? indTarget || 'Ótimo' : formatValue(numTarget, indUnit),
        direction: indDir,
      });
      applyPayload(payload, `Indicador "${indName.trim()}" cadastrado!`);
      setIndName('');
      setIndTarget('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao cadastrar indicador.', 'error');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Card
        sx={{
          p: 3,
          color: '#FFFFFF',
          background: 'linear-gradient(115deg, #102C50 0%, #173E68 58%, #286DA8 100%)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 2,
          flexWrap: 'wrap',
        }}
      >
        <Box sx={{ maxWidth: 640 }}>
          <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.6px', color: '#9CC9ED' }}>
            CENTRAL DE CONTROLE
          </Typography>
          <Typography variant="h5" sx={{ color: '#FFFFFF', my: 0.75 }}>Personalize sua gestão.</Typography>
          <Typography sx={{ fontSize: 13, color: '#D0E2F2' }}>
            Organize departamentos, configure indicadores e mantenha a estrutura do NOVA RESULTS alinhada à operação.
          </Typography>
        </Box>
        <Box sx={{ width: 72, height: 72, borderRadius: 4, bgcolor: 'rgba(255,255,255,0.12)', display: 'grid', placeItems: 'center' }}>
          <SettingsRoundedIcon sx={{ fontSize: 38, color: '#D5EAFF' }} />
        </Box>
      </Card>

      <Grid container spacing={2}>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 2.25 }}>
            <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Departamentos ativos</Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50' }}>{departments.length}</Typography>
            <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>{departments.length - customCount} padrão</Typography>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 2.25 }}>
            <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Indicadores cadastrados</Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50' }}>{indicators.length}</Typography>
            <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Incluindo etapas de Sinistro</Typography>
          </Card>
        </Grid>
        <Grid item xs={12} sm={4}>
          <Card sx={{ p: 2.25 }}>
            <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Departamentos personalizados</Typography>
            <Typography sx={{ fontSize: 26, fontWeight: 900, color: '#102C50' }}>{customCount}</Typography>
            <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>Criados pela administração</Typography>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={2.5} alignItems="flex-start">
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Departamentos</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>Crie e organize as áreas administrativas.</Typography>
              <Box component="form" onSubmit={handleAddDept} sx={{ display: 'flex', gap: 1, mb: 2.5 }}>
                <TextField
                  label="Nome do novo departamento"
                  placeholder="Ex.: Gente & Gestão"
                  size="small"
                  fullWidth
                  value={newDept}
                  onChange={(e) => setNewDept(e.target.value)}
                />
                <Button type="submit" variant="contained" sx={{ whiteSpace: 'nowrap' }}>+ Adicionar</Button>
              </Box>
              <Stack spacing={1} sx={{ maxHeight: 320, overflowY: 'auto' }}>
                {departments.map((d) => (
                  <Box
                    key={d.id}
                    sx={{
                      p: 1.25,
                      borderRadius: 2,
                      border: '1px solid #EDF1F5',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{d.name}</Typography>
                      <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>
                        {d.hasStages ? '5 etapas operacionais' : d.isDefault ? 'Departamento padrão' : 'Departamento personalizado'}
                      </Typography>
                    </Box>
                    <Chip
                      size="small"
                      label={d.isDefault ? 'PADRÃO' : 'PERSONALIZADO'}
                      color={d.isDefault ? 'primary' : 'success'}
                      variant="outlined"
                      sx={{ fontSize: 10, fontWeight: 800 }}
                    />
                  </Box>
                ))}
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Novo indicador</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>Adicione métricas e metas aos departamentos.</Typography>
              <Box component="form" onSubmit={handleAddIndicator}>
                <Stack spacing={1.75}>
                  <TextField select label="Departamento / Etapa" size="small" fullWidth value={indDept} onChange={(e) => setIndDept(e.target.value)}>
                    {deptOptions.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                  </TextField>
                  <TextField label="Nome do indicador" placeholder="Ex.: Índice de produtividade" size="small" fullWidth value={indName} onChange={(e) => setIndName(e.target.value)} />
                  <Grid container spacing={1.5}>
                    <Grid item xs={6}>
                      <TextField select label="Unidade" size="small" fullWidth value={indUnit} onChange={(e) => setIndUnit(e.target.value)}>
                        <MenuItem value="%">Percentual (%)</MenuItem>
                        <MenuItem value="horas">Horas</MenuItem>
                        <MenuItem value="dias">Dias</MenuItem>
                        <MenuItem value="minutos">Minutos</MenuItem>
                        <MenuItem value="R$">Reais (R$)</MenuItem>
                        <MenuItem value="nota">Nota</MenuItem>
                        <MenuItem value="unidades/mês">Unidades/mês</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid item xs={6}>
                      <TextField
                        label="Valor da meta"
                        type={indDir === 'qualitative' ? 'text' : 'number'}
                        size="small"
                        fullWidth
                        value={indTarget}
                        onChange={(e) => setIndTarget(e.target.value)}
                      />
                    </Grid>
                  </Grid>
                  <TextField select label="Regra de desempenho" size="small" fullWidth value={indDir} onChange={(e) => setIndDir(e.target.value)}>
                    <MenuItem value="higher">Quanto maior, melhor</MenuItem>
                    <MenuItem value="lower">Quanto menor, melhor</MenuItem>
                    <MenuItem value="qualitative">Qualitativo</MenuItem>
                  </TextField>
                  <Button type="submit" variant="contained" fullWidth>Salvar indicador</Button>
                </Stack>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Typography variant="h6" sx={{ fontSize: 15, mb: 1.5 }}>Identidade visual institucional</Typography>
              <Grid container spacing={1.5}>
                {[
                  { name: 'Azul institucional', hex: '#102C50' },
                  { name: 'Azul de destaque', hex: '#246AA7' },
                  { name: 'Azul claro', hex: '#EAF3FB' },
                ].map((c) => (
                  <Grid item xs={12} sm={4} key={c.hex}>
                    <Box sx={{ p: 1.5, borderRadius: 2, border: '1px solid #E2E9F1', display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: c.hex, border: '1px solid #CBD5E1' }} />
                      <Box>
                        <Typography sx={{ fontSize: 12.5, fontWeight: 700 }}>{c.name}</Typography>
                        <Typography sx={{ fontSize: 11, color: 'text.secondary' }}>{c.hex}</Typography>
                      </Box>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Stack>
  );
};
