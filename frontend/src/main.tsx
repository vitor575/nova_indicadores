import React from 'react';
import ReactDOM from 'react-dom/client';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { BrowserRouter } from 'react-router-dom';
import { novaResultsTheme } from './theme';
import { ResultsProvider } from './context/ResultsContext';
import { App } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider theme={novaResultsTheme}>
      <CssBaseline />
      <BrowserRouter>
        <ResultsProvider>
          <App />
        </ResultsProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
