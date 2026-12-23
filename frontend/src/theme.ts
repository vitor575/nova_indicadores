import { createTheme } from '@mui/material/styles';

export const novaResultsTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#246AA7',
      dark: '#102C50',
      light: '#58A9ED',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#173E68',
      light: '#2878C8',
      dark: '#0B2340',
      contrastText: '#FFFFFF',
    },
    success: {
      main: '#159568',
      light: '#E7F6EF',
    },
    warning: {
      main: '#C88718',
      light: '#FFF4DC',
    },
    error: {
      main: '#C94B54',
      light: '#FFEDED',
    },
    background: {
      default: '#F3F6FA',
      paper: '#FFFFFF',
    },
    text: {
      primary: '#172B42',
      secondary: '#64748B',
    },
    divider: '#E2E9F1',
  },
  typography: {
    fontFamily: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif",
    h4: { fontWeight: 800, letterSpacing: '-0.02em', color: '#102C50' },
    h5: { fontWeight: 800, letterSpacing: '-0.015em', color: '#102C50' },
    h6: { fontWeight: 700, color: '#172B42' },
    button: { textTransform: 'none', fontWeight: 700 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: '#F3F6FA',
          color: '#172B42',
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 14,
          border: '1px solid #E2E9F1',
          boxShadow: '0 8px 26px rgba(16, 44, 80, 0.06)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 9,
        },
        containedPrimary: {
          background: 'linear-gradient(110deg, #102C50 0%, #246AA7 100%)',
          boxShadow: '0 6px 16px rgba(16, 44, 80, 0.18)',
          '&:hover': {
            background: 'linear-gradient(110deg, #173E68 0%, #2878C8 100%)',
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        head: {
          fontSize: '0.7rem',
          fontWeight: 800,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          color: '#64748B',
          backgroundColor: '#F8FAFD',
          borderBottom: '1px solid #E2E9F1',
        },
      },
    },
  },
});
