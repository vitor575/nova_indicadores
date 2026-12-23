import React from 'react';
import { Box, Button, Dialog, DialogContent, IconButton, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useResults } from '../context/ResultsContext';

export const WelcomeModal: React.FC = () => {
  const { user, showWelcome, dismissWelcome } = useResults();
  if (!user) return null;

  return (
    <Dialog
      open={showWelcome}
      onClose={dismissWelcome}
      maxWidth="sm"
      fullWidth
      PaperProps={{
        sx: {
          borderRadius: 4,
          overflow: 'hidden',
          background: 'linear-gradient(135deg, #102C50 0%, #173E68 58%, #246AA7 100%)',
          color: '#FFFFFF',
          border: '1px solid rgba(255,255,255,0.18)',
        },
      }}
    >
      <IconButton
        onClick={dismissWelcome}
        aria-label="Fechar boas-vindas"
        sx={{ position: 'absolute', right: 12, top: 12, color: '#D7E8F8' }}
      >
        <CloseRoundedIcon />
      </IconButton>
      <DialogContent sx={{ p: { xs: 3, sm: 4 }, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 3, alignItems: 'center' }}>
        <Box
          component="img"
          src={user.photo || '/assets/welcome-default.jpg'}
          alt={user.name}
          sx={{
            width: 132,
            height: 132,
            borderRadius: '50%',
            objectFit: 'cover',
            border: '4px solid rgba(255,255,255,0.28)',
            boxShadow: '0 12px 28px rgba(6, 23, 42, 0.4)',
            flexShrink: 0,
          }}
        />
        <Box>
          <Typography sx={{ fontSize: 10, fontWeight: 800, letterSpacing: '1.6px', color: '#9BD1FA' }}>
            NOVA RESULTS · JUNTOS SOMOS MAIS FORTES
          </Typography>
          <Typography variant="h5" sx={{ color: '#FFFFFF', mt: 0.75, mb: 1.25 }}>
            Olá, {user.name}!
          </Typography>
          <Typography sx={{ fontSize: 13, lineHeight: 1.65, color: '#D7E8F8', mb: 1.5 }}>
            Grandes resultados não são construídos por uma pessoa só. Eles nascem da união de talentos, da colaboração
            diária e do compromisso de cada um com um objetivo em comum.
          </Typography>
          <Typography sx={{ fontSize: 12, fontWeight: 700, color: '#9BD1FA', mb: 2.25 }}>
            Uma equipe. Um propósito. Grandes resultados.
          </Typography>
          <Button
            variant="contained"
            onClick={dismissWelcome}
            sx={{
              background: '#FFFFFF',
              color: '#102C50',
              fontWeight: 800,
              px: 3,
              '&:hover': { background: '#EAF4FC' },
            }}
          >
            Vamos aos resultados
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
};
