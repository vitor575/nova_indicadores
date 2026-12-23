import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  IconButton,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import PlayCircleOutlineRoundedIcon from '@mui/icons-material/PlayCircleOutlineRounded';
import { useSearchParams } from 'react-router-dom';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';

export const AcademyPage: React.FC = () => {
  const { data, applyPayload, notify } = useResults();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = searchParams.get('secao') === 'contrato' ? 'contrato' : 'videoaulas';

  const [title, setTitle] = useState('');
  const [type, setType] = useState('Videoaula');
  const [department, setDepartment] = useState('Geral');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');

  const lessons = data?.academyLessons || [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return notify('Informe o título da aula.', 'warning');
    try {
      const payload = await api.addLesson({
        title: title.trim(),
        type,
        department,
        description: description.trim(),
        url: url.trim(),
      });
      applyPayload(payload, 'Videoaula adicionada à Nova Academia!');
      setTitle('');
      setDescription('');
      setUrl('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar aula.', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const payload = await api.deleteLesson(id);
      applyPayload(payload, 'Videoaula removida.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao remover aula.', 'error');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Card
        sx={{
          p: { xs: 2.5, sm: 3.5 },
          color: '#FFFFFF',
          background: 'linear-gradient(115deg, #102C50 0%, #173E68 58%, #286DA8 100%)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 3,
          flexWrap: 'wrap',
        }}
      >
        <Box sx={{ maxWidth: 640 }}>
          <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.5px', color: '#9DC9ED' }}>
            UNIVERSIDADE CORPORATIVA · NOVA PROTEÇÃO
          </Typography>
          <Typography variant="h4" sx={{ color: '#FFFFFF', mt: 0.75, mb: 1, fontSize: { xs: 24, sm: 30 } }}>
            Conhecimento que transforma <Box component="span" sx={{ color: '#9BD1FA' }}>resultados</Box>.
          </Typography>
          <Typography sx={{ fontSize: 13, color: '#D3E4F3', lineHeight: 1.6 }}>
            Acesse videoaulas oficiais, treinamentos operacionais do Ileva e o guia interativo do Contrato de Participação.
          </Typography>
        </Box>
        <Box sx={{ position: 'relative', textAlign: 'center', mx: { xs: 'auto', md: 0 } }}>
          <Box
            component="img"
            src="/assets/academy-mascot.png"
            alt="Mascote N.O.V.A."
            sx={{ height: { xs: 165, sm: 210 }, objectFit: 'contain', filter: 'drop-shadow(0 12px 20px rgba(6,26,51,0.45))' }}
          />
          <Box sx={{ bgcolor: 'rgba(255,255,255,0.95)', color: '#102C50', px: 1.5, py: 0.75, borderRadius: 2, mt: -1 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 800 }}>Olá, sou o N.O.V.A.</Typography>
            <Typography sx={{ fontSize: 9.5, color: '#64748B' }}>Seu guia de aprendizagem</Typography>
          </Box>
        </Box>
      </Card>

      <Card sx={{ px: 1 }}>
        <Tabs
          value={section}
          onChange={(_, val) => setSearchParams(val === 'contrato' ? { secao: 'contrato' } : {})}
        >
          <Tab value="videoaulas" label={`Videoaulas (${lessons.length})`} sx={{ fontWeight: 800 }} />
          <Tab value="contrato" label="Contrato de Participação (Interativo)" sx={{ fontWeight: 800 }} />
        </Tabs>
      </Card>

      {section === 'videoaulas' ? (
        <Card>
          <CardContent sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ fontSize: 15, mb: 0.5 }}>Catálogo de Videoaulas</Typography>
            <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 2 }}>
              Conteúdos de treinamento organizados para reprodução direta na plataforma.
            </Typography>

            <Box component="form" onSubmit={handleAdd} sx={{ p: 2, borderRadius: 2.5, bgcolor: '#F7FAFD', border: '1px solid #E6EEF5', mb: 2.5 }}>
              <Grid container spacing={1.5}>
                <Grid item xs={12} md={5}>
                  <TextField label="Título da aula" size="small" fullWidth value={title} onChange={(e) => setTitle(e.target.value)} />
                </Grid>
                <Grid item xs={6} md={3}>
                  <TextField select label="Tipo" size="small" fullWidth value={type} onChange={(e) => setType(e.target.value)}>
                    <MenuItem value="Videoaula">Videoaula</MenuItem>
                    <MenuItem value="Treinamento">Treinamento</MenuItem>
                    <MenuItem value="Material complementar">Material complementar</MenuItem>
                  </TextField>
                </Grid>
                <Grid item xs={6} md={4}>
                  <TextField label="Departamento / Trilha" size="small" fullWidth value={department} onChange={(e) => setDepartment(e.target.value)} />
                </Grid>
                <Grid item xs={12} md={5}>
                  <TextField label="Descrição da aula" size="small" fullWidth value={description} onChange={(e) => setDescription(e.target.value)} />
                </Grid>
                <Grid item xs={12} md={4}>
                  <TextField label="Link do vídeo (Google Drive /preview)" size="small" fullWidth value={url} onChange={(e) => setUrl(e.target.value)} />
                </Grid>
                <Grid item xs={12} md={3}>
                  <Button type="submit" variant="contained" fullWidth sx={{ height: 40 }}>
                    + Adicionar videoaula
                  </Button>
                </Grid>
              </Grid>
            </Box>

            <Grid container spacing={2.5}>
              {lessons.map((lesson, idx) => {
                const isEmbed = /drive\.google\.com\/file\/d\/.+\/preview/i.test(lesson.url || '');
                return (
                  <Grid item xs={12} md={6} key={lesson.id}>
                    <Card sx={{ overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
                      <Box sx={{ position: 'relative', width: '100%', aspectRatio: '16/9', bgcolor: '#071326' }}>
                        {isEmbed ? (
                          <Box
                            component="iframe"
                            src={lesson.url}
                            title={lesson.title}
                            allowFullScreen
                            sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 }}
                          />
                        ) : (
                          <Box sx={{ height: '100%', display: 'grid', placeItems: 'center', color: '#CBD5E1', p: 2, textAlign: 'center' }}>
                            <PlayCircleOutlineRoundedIcon sx={{ fontSize: 44, mb: 0.5 }} />
                            <Typography sx={{ fontSize: 12 }}>Link externo ou vídeo não incorporável</Typography>
                          </Box>
                        )}
                      </Box>
                      <CardContent sx={{ flex: 1 }}>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                          <Chip label={`VIDEOAULA ${idx + 1}`} size="small" color="primary" sx={{ fontSize: 10, fontWeight: 800, height: 22 }} />
                          <Chip label={lesson.department} size="small" variant="outlined" sx={{ fontSize: 10, height: 22 }} />
                        </Stack>
                        <Typography sx={{ fontSize: 14.5, fontWeight: 800, mb: 0.75 }}>{lesson.title}</Typography>
                        <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>{lesson.description}</Typography>
                      </CardContent>
                      <Box sx={{ px: 2, py: 1, borderTop: '1px solid #EDF1F5', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography sx={{ fontSize: 11, color: '#64748B' }}>▶ Reprodução na Nova Academia</Typography>
                        <IconButton size="small" color="error" onClick={() => void handleDelete(lesson.id)}>
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    </Card>
                  </Grid>
                );
              })}
            </Grid>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ fontSize: 15, mb: 1.5 }}>
              Contrato de Participação — Guia Interativo e Checklist
            </Typography>
            <Box
              component="iframe"
              title="Contrato de Participação"
              src="/assets/contrato-participacao.html"
              sx={{ width: '100%', height: 780, border: '1px solid #E2E9F1', borderRadius: 2 }}
            />
          </CardContent>
        </Card>
      )}
    </Stack>
  );
};
