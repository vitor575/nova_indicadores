import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Alert, Snackbar } from '@mui/material';
import { api, getStoredToken, setStoredToken } from '../services/api';
import type { BootstrapPayload, User } from '../types/results';

interface ToastState {
  open: boolean;
  message: string;
  severity: 'success' | 'error' | 'info' | 'warning';
}

interface ResultsContextValue {
  user: User | null;
  data: BootstrapPayload | null;
  loading: boolean;
  syncing: boolean;
  showWelcome: boolean;
  dismissWelcome: () => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshBootstrap: () => Promise<void>;
  syncIleva: (params?: { dateFrom?: string; dateTo?: string; applyToIndicators?: boolean }) => Promise<void>;
  syncMock: () => Promise<void>;
  applyPayload: (payload: BootstrapPayload, toastMsg?: string) => void;
  canAccess: (permissionKey: string) => boolean;
  notify: (message: string, severity?: ToastState['severity']) => void;
}

const ResultsContext = createContext<ResultsContextValue | null>(null);

export const ResultsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [toast, setToast] = useState<ToastState>({ open: false, message: '', severity: 'info' });

  const notify = useCallback((message: string, severity: ToastState['severity'] = 'success') => {
    setToast({ open: true, message, severity });
  }, []);

  const applyPayload = useCallback(
    (payload: BootstrapPayload, toastMsg?: string) => {
      setData(payload);
      setUser(payload.user);
      if (toastMsg) notify(toastMsg, 'success');
    },
    [notify]
  );

  const refreshBootstrap = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const payload = await api.bootstrap();
      setData(payload);
      setUser(payload.user);
    } catch {
      setStoredToken('');
      setUser(null);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshBootstrap();
  }, [refreshBootstrap]);

  const login = useCallback(
    async (username: string, password: string) => {
      const res = await api.login(username, password);
      setStoredToken(res.token);
      setUser(res.user);
      const payload = await api.bootstrap();
      setData(payload);
      setUser(payload.user);
      setShowWelcome(true);
      notify(`Bem-vindo(a), ${payload.user.name}!`, 'success');
    },
    [notify]
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // ignore network error on logout
    }
    setStoredToken('');
    setUser(null);
    setData(null);
    setShowWelcome(false);
  }, []);

  const syncIleva = useCallback(
    async (params?: { dateFrom?: string; dateTo?: string; applyToIndicators?: boolean }) => {
      setSyncing(true);
      try {
        const payload = await api.syncIleva(params);
        setData(payload);
        setUser(payload.user);
        const s = payload.ilevaSyncResult?.summary;
        const msg = s
          ? `Ileva SGA sincronizado: ${s.leadsPeriodoTotal.toLocaleString('pt-BR')} leads no período, ${s.regionais} regionais e ${s.eventos.toLocaleString('pt-BR')} eventos.`
          : 'Sincronização com a API do Ileva SGA concluída!';
        notify(msg, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Falha ao sincronizar com a API do Ileva.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [notify]
  );

  const syncMock = useCallback(async () => {
    setSyncing(true);
    try {
      const payload = await api.syncMock();
      setData(payload);
      setUser(payload.user);
      const added = payload.syncSummary?.addedTickets ?? 0;
      notify(`Sincronização Mock concluída (+${added} atendimentos EZ Chat simulados).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Falha na sincronização mock.', 'error');
    } finally {
      setSyncing(false);
    }
  }, [notify]);

  const canAccess = useCallback(
    (permissionKey: string): boolean => {
      if (!user) return false;
      if (user.role === 'Diretoria' && user.username === 'admin') return true;
      return (user.permissions || []).includes(permissionKey);
    },
    [user]
  );

  return (
    <ResultsContext.Provider
      value={{
        user,
        data,
        loading,
        syncing,
        showWelcome,
        dismissWelcome: () => setShowWelcome(false),
        login,
        logout,
        refreshBootstrap,
        syncIleva,
        syncMock,
        applyPayload,
        canAccess,
        notify,
      }}
    >
      {children}
      <Snackbar
        open={toast.open}
        autoHideDuration={4200}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert
          onClose={() => setToast((prev) => ({ ...prev, open: false }))}
          severity={toast.severity}
          variant="filled"
          sx={{ borderRadius: 2.5, fontWeight: 600 }}
        >
          {toast.message}
        </Alert>
      </Snackbar>
    </ResultsContext.Provider>
  );
};

export function useResults(): ResultsContextValue {
  const ctx = useContext(ResultsContext);
  if (!ctx) throw new Error('useResults deve ser usado dentro de ResultsProvider');
  return ctx;
}
