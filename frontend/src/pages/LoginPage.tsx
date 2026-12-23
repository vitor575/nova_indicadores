import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useResults } from '../context/ResultsContext';

export const LoginPage: React.FC = () => {
  const { login } = useResults();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('nova123');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao autenticar.');
    } finally {
      setSubmitting(false);
    }
  };

  const quickFill = (u: string) => {
    setUsername(u);
    setPassword('nova123');
    setError('');
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        p: 2.5,
        background: 'radial-gradient(circle at 75% 20%, #2B6CA5 0%, #173E68 32%, #102C50 72%)',
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 460, borderRadius: 5, boxShadow: '0 25px 80px rgba(6, 23, 42, 0.45)' }}>
        <CardContent sx={{ p: { xs: 3.5, sm: 4.5 } }}>
          <Typography
            align="center"
            sx={{
              fontSize: { xs: 34, sm: 40 },
              fontWeight: 900,
              letterSpacing: '-1.5px',
              lineHeight: 1.05,
              color: '#102C50',
            }}
          >
            NOVA <Box component="span" sx={{ color: '#1685D2' }}>RESULTS</Box>
          </Typography>
          <Typography
            align="center"
            sx={{ fontSize: 10, letterSpacing: '1.65px', color: '#64748B', fontWeight: 800, mt: 1, mb: 2 }}
          >
            PERFORMANCE · INTELLIGENCE · RESULTS
          </Typography>
          <Typography
            align="center"
            sx={{ color: '#173E68', fontSize: 13.5, fontWeight: 700, lineHeight: 1.45, mb: 2.5 }}
          >
            Superar resultados não é apenas o nosso objetivo — é a nossa Cultura.
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>
              {error}
            </Alert>
          )}

          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2}>
              <TextField
                label="Usuário"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                fullWidth
                size="small"
                autoComplete="username"
              />
              <TextField
                label="Senha"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                fullWidth
                size="small"
                autoComplete="current-password"
              />
              <Button type="submit" variant="contained" fullWidth size="large" disabled={submitting} sx={{ py: 1.3 }}>
                {submitting ? 'Acessando...' : 'Acessar NOVA RESULTS'}
              </Button>
            </Stack>
          </Box>

          <Typography align="center" sx={{ fontSize: 12, color: '#64748B', mt: 2 }}>
            Centro de inteligência e acompanhamento de resultados da Nova Proteção.
          </Typography>

          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Box
              component="img"
              src="/assets/logo-login.png"
              alt="Logo Nova Proteção"
              sx={{ maxWidth: 128, height: 'auto', objectFit: 'contain' }}
            />
          </Box>

          <Box sx={{ mt: 2.5, pt: 2, borderTop: '1px solid #E2E9F1', textAlign: 'center' }}>
            <Typography sx={{ fontSize: 11, color: '#64748B', mb: 1 }}>
              Perfis de teste local (senha: <b>nova123</b>):
            </Typography>
            <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" useFlexGap>
              <Chip label="admin (Diretoria)" size="small" onClick={() => quickFill('admin')} clickable color={username === 'admin' ? 'primary' : 'default'} />
              <Chip label="cadastro (Gerente)" size="small" onClick={() => quickFill('cadastro')} clickable color={username === 'cadastro' ? 'primary' : 'default'} />
              <Chip label="sinistro (Supervisor)" size="small" onClick={() => quickFill('sinistro')} clickable color={username === 'sinistro' ? 'primary' : 'default'} />
            </Stack>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};
