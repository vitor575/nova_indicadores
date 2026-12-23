import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import PersonAddRoundedIcon from '@mui/icons-material/PersonAddRounded';
import { useResults } from '../context/ResultsContext';
import { api } from '../services/api';
import type { User } from '../types/results';

const ROLES = ['Colaborador', 'Supervisor', 'Gerente', 'Diretoria'];

function userPermissionGroups(u: User): string[] {
  const vals = u.permissions || [];
  if (!vals.length) return ['Sem permissões'];
  const out: string[] = [];
  if (vals.some((v) => ['Dashboard', 'Indicadores', 'ServicePulse', 'Relatorios', 'Ranking'].includes(v))) out.push('Painel');
  if (vals.some((v) => v.startsWith('Departamento:'))) out.push('Departamentos');
  if (vals.some((v) => ['Documentos', 'Academia'].includes(v))) out.push('Documentos');
  if (vals.some((v) => ['Equipe', 'Configuracoes', 'Integracoes'].includes(v))) out.push('Administração');
  return out.length ? out : ['Sem permissões'];
}

export const UsersPage: React.FC = () => {
  const { data, applyPayload, notify } = useResults();
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('Todos');
  const [statusFilter, setStatusFilter] = useState('Todos');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | undefined>(undefined);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Colaborador');
  const [department, setDepartment] = useState('Todos');
  const [permissions, setPermissions] = useState<string[]>([]);
  const [photo, setPhoto] = useState('');

  const users = data?.users || [];
  const departments = data?.departments || [];

  const permissionGroups = useMemo(
    () => ({
      Painel: [
        ['Dashboard', 'Visão geral'],
        ['Indicadores', 'Indicadores'],
        ['ServicePulse', 'Service Pulse'],
        ['Relatorios', 'Relatórios'],
        ['Ranking', 'Ranking'],
      ],
      Departamentos: departments.map((d) => [`Departamento:${d.name}`, d.name]),
      Documentos: [
        ['Documentos', 'Biblioteca de documentos'],
        ['Academia', 'Nova Academia'],
      ],
      Administração: [
        ['Equipe', 'Usuários e permissões'],
        ['Configuracoes', 'Configurações'],
        ['Integracoes', 'Integrações'],
      ],
    }),
    [departments]
  );

  const allPermKeys = useMemo(
    () => Object.values(permissionGroups).flat().map(([k]) => k),
    [permissionGroups]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q) && !u.username.toLowerCase().includes(q)) return false;
      if (groupFilter !== 'Todos' && !userPermissionGroups(u).includes(groupFilter)) return false;
      if (statusFilter === 'Ativo' && !u.active) return false;
      if (statusFilter === 'Inativo' && u.active) return false;
      return true;
    });
  }, [users, search, groupFilter, statusFilter]);

  const openModal = (u?: User) => {
    if (u) {
      setEditingId(u.id);
      setName(u.name);
      setUsername(u.username);
      setPassword('');
      setRole(u.role);
      setDepartment(u.department);
      setPermissions(u.permissions || []);
      setPhoto(u.photo || '');
    } else {
      setEditingId(undefined);
      setName('');
      setUsername('');
      setPassword('');
      setRole('Colaborador');
      setDepartment(departments[0]?.name || 'Todos');
      setPermissions(['Dashboard', 'Indicadores']);
      setPhoto('');
    }
    setModalOpen(true);
  };

  const handlePhotoUpload = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 320;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhoto(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const togglePerm = (key: string) => {
    setPermissions((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSave = async () => {
    if (!name.trim() || !username.trim()) return notify('Preencha nome e login.', 'warning');
    if (!editingId && !password) return notify('Informe uma senha inicial.', 'warning');
    try {
      const payload = await api.saveUser({
        id: editingId,
        name: name.trim(),
        username: username.trim(),
        password: password || undefined,
        role,
        department,
        permissions,
        active: true,
        photo,
      });
      applyPayload(payload, editingId ? 'Usuário atualizado com sucesso!' : 'Novo usuário criado!');
      setModalOpen(false);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao salvar usuário.', 'error');
    }
  };

  const handleToggleActive = async (u: User) => {
    try {
      const payload = await api.toggleUserActive(u.id);
      applyPayload(payload, `Acesso de ${u.name} ${u.active ? 'inativado' : 'reativado'}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao alterar status.', 'error');
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">Usuários e níveis de acesso (RBAC)</Typography>
          <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
            Controle exatamente quais telas e departamentos cada colaborador pode acessar.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<PersonAddRoundedIcon />} onClick={() => openModal()}>
          Novo usuário
        </Button>
      </Box>

      <Card>
        <CardContent sx={{ p: 2.5 }}>
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid item xs={12} md={5}>
              <TextField fullWidth size="small" label="Buscar colaborador (nome ou login)" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Grid>
            <Grid item xs={6} md={4}>
              <TextField select fullWidth size="small" label="Grupo de permissões" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)}>
                <MenuItem value="Todos">Todos os grupos</MenuItem>
                <MenuItem value="Painel">Painel</MenuItem>
                <MenuItem value="Departamentos">Departamentos</MenuItem>
                <MenuItem value="Documentos">Documentos</MenuItem>
                <MenuItem value="Administração">Administração</MenuItem>
                <MenuItem value="Sem permissões">Sem permissões</MenuItem>
              </TextField>
            </Grid>
            <Grid item xs={6} md={3}>
              <TextField select fullWidth size="small" label="Status do acesso" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <MenuItem value="Todos">Todos</MenuItem>
                <MenuItem value="Ativo">Ativos</MenuItem>
                <MenuItem value="Inativo">Inativos</MenuItem>
              </TextField>
            </Grid>
          </Grid>

          <Typography sx={{ fontSize: 12, color: 'text.secondary', mb: 1.5 }}>
            Exibindo <b>{filtered.length}</b> de {users.length} colaborador(es)
          </Typography>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Colaborador</TableCell>
                  <TableCell>Login</TableCell>
                  <TableCell>Departamento</TableCell>
                  <TableCell>Perfil</TableCell>
                  <TableCell>Grupos de permissões</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Ações</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filtered.map((u) => (
                  <TableRow key={u.id} hover sx={{ opacity: u.active ? 1 : 0.6 }}>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                        <Avatar src={u.photo || undefined} sx={{ width: 30, height: 30, fontSize: 11, bgcolor: '#E3F1FC', color: '#176BB2' }}>
                          {u.name.slice(0, 2).toUpperCase()}
                        </Avatar>
                        <b>{u.name}</b>
                      </Box>
                    </TableCell>
                    <TableCell>{u.username}</TableCell>
                    <TableCell>{u.department}</TableCell>
                    <TableCell>{u.role}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        {userPermissionGroups(u).map((g) => (
                          <Chip key={g} label={g} size="small" sx={{ fontSize: 10, height: 22 }} />
                        ))}
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={u.active ? 'Ativo' : 'Inativo'}
                        color={u.active ? 'success' : 'error'}
                        variant="outlined"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={1} justifyContent="flex-end">
                        <Button size="small" variant="outlined" onClick={() => openModal(u)}>Editar</Button>
                        <Button
                          size="small"
                          color={u.active ? 'error' : 'success'}
                          variant="text"
                          onClick={() => void handleToggleActive(u)}
                        >
                          {u.active ? 'Inativar' : 'Reativar'}
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      <Dialog open={modalOpen} onClose={() => setModalOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>{editingId ? 'Editar usuário' : 'Novo usuário'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField label="Nome completo" fullWidth size="small" value={name} onChange={(e) => setName(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField label="Login" fullWidth size="small" value={username} onChange={(e) => setUsername(e.target.value)} />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  label={editingId ? 'Nova senha (opcional)' : 'Senha inicial'}
                  type="password"
                  fullWidth
                  size="small"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField select label="Perfil hierárquico" fullWidth size="small" value={role} onChange={(e) => setRole(e.target.value)}>
                  {ROLES.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField select label="Departamento" fullWidth size="small" value={department} onChange={(e) => setDepartment(e.target.value)}>
                  <MenuItem value="Todos">Todos</MenuItem>
                  {departments.map((d) => <MenuItem key={d.id} value={d.name}>{d.name}</MenuItem>)}
                </TextField>
              </Grid>
            </Grid>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar src={photo || undefined} sx={{ width: 56, height: 56 }} />
              <Button component="label" variant="outlined" size="small">
                Foto para boas-vindas
                <input hidden type="file" accept="image/*" onChange={(e) => handlePhotoUpload(e.target.files?.[0])} />
              </Button>
            </Box>

            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: '#F1F6FB' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography sx={{ fontWeight: 800, fontSize: 13.5 }}>Permissões de acesso</Typography>
                <Stack direction="row" spacing={1}>
                  <Button size="small" onClick={() => setPermissions(allPermKeys)}>Selecionar todas</Button>
                  <Button size="small" color="inherit" onClick={() => setPermissions([])}>Limpar</Button>
                </Stack>
              </Box>
              <Grid container spacing={1.5}>
                {Object.entries(permissionGroups).map(([group, items]) => (
                  <Grid item xs={12} sm={6} key={group}>
                    <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: '#FFFFFF', border: '1px solid #E2E9F1' }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 800, color: '#173E68', mb: 0.75 }}>{group}</Typography>
                      <Stack>
                        {items.map(([key, label]) => (
                          <FormControlLabel
                            key={key}
                            control={<Checkbox size="small" checked={permissions.includes(key)} onChange={() => togglePerm(key)} />}
                            label={<Typography sx={{ fontSize: 12 }}>{label}</Typography>}
                          />
                        ))}
                      </Stack>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setModalOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={() => void handleSave()}>Salvar usuário e permissões</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
};
