import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import { useSearchParams } from 'react-router-dom';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';

const OP_DEPTS = [
  'Recebíveis', 'Cadastro', 'Retenção', 'Marketing',
  'Comunicado', 'Regulagem', 'Sindicância', 'Compras', 'Etapa em Oficina',
  'Qualidade', 'Ouvidoria',
];

export const DocumentsPage: React.FC = () => {
  const { data, applyPayload, notify } = useResults();
  const [searchParams] = useSearchParams();
  const initialDept = searchParams.get('dept') || 'Cadastro';

  const [selectedDept, setSelectedDept] = useState(OP_DEPTS.includes(initialDept) ? initialDept : 'Cadastro');
  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('1.0');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');

  const docs = (data?.operationalDocs || []).filter((d) => d.department === selectedDept);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return notify('Informe o título do documento.', 'warning');
    try {
      const payload = await api.addDoc({
        department: selectedDept,
        title: title.trim(),
        version: version.trim() || '1.0',
        description: description.trim(),
        url: url.trim(),
      });
      applyPayload(payload, 'Documento adicionado à biblioteca!');
      setTitle('');
      setDescription('');
      setUrl('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao adicionar documento.', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const payload = await api.deleteDoc(id);
      applyPayload(payload, 'Documento removido.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover documento.', 'error');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Card
        sx={{
          p: 3,
          color: '#FFFFFF',
          background: 'linear-gradient(115deg, #102C50 0%, #173E68 58%, #286DA8 100%)',
        }}
      >
        <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.5px', color: '#9DC9ED' }}>
          BASE DE CONHECIMENTO · NOVA PROTEÇÃO
        </Typography>
        <Typography variant="h5" sx={{ color: '#FFFFFF', mt: 0.5, mb: 0.5 }}>
          Documento Operacional
        </Typography>
        <Typography sx={{ fontSize: 13, color: '#D3E4F3' }}>
          Consulte procedimentos, padrões, fluxos e orientações de trabalho de cada departamento em um único lugar.
        </Typography>
      </Card>

      <Card sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {OP_DEPTS.map((d) => (
            <Chip
              key={d}
              label={d}
              clickable
              onClick={() => setSelectedDept(d)}
              color={selectedDept === d ? 'primary' : 'default'}
              variant={selectedDept === d ? 'filled' : 'outlined'}
              sx={{ fontWeight: 700 }}
            />
          ))}
        </Stack>
      </Card>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Box>
              <Typography variant="h6" sx={{ fontSize: 15 }}>Documentos de {selectedDept}</Typography>
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                Biblioteca versionada de procedimentos e materiais de apoio.
              </Typography>
            </Box>
            <Chip label={`${docs.length} documento(s)`} size="small" sx={{ bgcolor: '#EAF4FC', color: '#246AA7', fontWeight: 800 }} />
          </Box>

          <Box component="form" onSubmit={handleAdd} sx={{ p: 2, borderRadius: 2.5, bgcolor: '#F7FAFD', border: '1px solid #E6EEF5', mb: 2.5 }}>
            <Grid container spacing={1.5}>
              <Grid item xs={12} md={6}>
                <TextField label="Título do documento" size="small" fullWidth value={title} onChange={(e) => setTitle(e.target.value)} />
              </Grid>
              <Grid item xs={12} md={2}>
                <TextField label="Versão" size="small" fullWidth value={version} onChange={(e) => setVersion(e.target.value)} />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField label="Link do arquivo (Drive / PDF)" size="small" fullWidth value={url} onChange={(e) => setUrl(e.target.value)} />
              </Grid>
              <Grid item xs={12} md={9}>
                <TextField label="Descrição / Orientação" size="small" fullWidth value={description} onChange={(e) => setDescription(e.target.value)} />
              </Grid>
              <Grid item xs={12} md={3}>
                <Button type="submit" variant="contained" fullWidth sx={{ height: 40 }}>
                  + Adicionar documento
                </Button>
              </Grid>
            </Grid>
          </Box>

          <Stack spacing={1.25}>
            {docs.map((doc) => (
              <Box
                key={doc.id}
                sx={{
                  p: 1.75,
                  borderRadius: 2.5,
                  border: '1px solid #EDF1F5',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2,
                  flexWrap: 'wrap',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0, flex: 1 }}>
                  <Box sx={{ width: 42, height: 44, borderRadius: 2, bgcolor: '#EAF3FB', color: '#246AA7', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
                    <DescriptionRoundedIcon />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>{doc.title}</Typography>
                    <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{doc.description || 'Documento operacional'}</Typography>
                    <Typography sx={{ fontSize: 10.5, color: '#94A1AF' }}>
                      Versão {doc.version} · Atualizado em {doc.date}
                    </Typography>
                  </Box>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  {doc.url && (
                    <Button size="small" variant="outlined" endIcon={<OpenInNewRoundedIcon />} href={doc.url} target="_blank" rel="noopener noreferrer">
                      Visualizar
                    </Button>
                  )}
                  <IconButton size="small" color="error" onClick={() => void handleDelete(doc.id)}>
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Stack>
              </Box>
            ))}
            {docs.length === 0 && (
              <Box sx={{ p: 4, textAlign: 'center', border: '1px dashed #CBD6E2', borderRadius: 2.5, color: 'text.secondary' }}>
                Nenhum documento cadastrado para <b>{selectedDept}</b> ainda.
              </Box>
            )}
          </Stack>
        </CardContent>
      </Card>

      {/* Painel interativo de Cadastro extraído do protótipo */}
      {selectedDept === 'Cadastro' && (
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ fontSize: 15, mb: 1.5 }}>
              Manual Interativo do Departamento de Cadastro
            </Typography>
            <Box
              component="iframe"
              title="Documento Operacional de Cadastro"
              src="/assets/cadastro-doc.html"
              sx={{ width: '100%', height: 740, border: '1px solid #E2E9F1', borderRadius: 2 }}
            />
          </CardContent>
        </Card>
      )}
    </Stack>
  );
};
