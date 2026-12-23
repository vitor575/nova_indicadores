# NOVA RESULTS — Nova Proteção

Centro de inteligência e acompanhamento de resultados da **Nova Proteção**.

## Módulos incluídos
- **Autenticação & RBAC:** Login com sessão no servidor, modal de boas-vindas personalizado e controle granular de permissões por tela e departamento.
- **Visão Geral / Dashboard:** KPIs consolidados de atendimento e atingimento médio por departamento.
- **Central de Indicadores:** Filtros por departamento, situação, ano e intervalo de datas.
- **Departamentos:** Recebíveis, Cadastro, Retenção, Marketing, Sinistro (5 etapas + Aging de Oficina), Qualidade e Ouvidoria — com histórico mensal (2025–2037), gráficos Recharts e Planos de Ação.
- **Service Pulse:** Painel de atendimento com 10 filtros combináveis (Mock EZ Chat pronto para integração).
- **Relatórios Gerenciais:** Comparativo por área, tendência mensal, mapa de calor e exportação CSV.
- **Ranking:** Pódio Top 3 Departamentos + 4 pódios individuais de atendimento.
- **Base de Conhecimento:** Documento Operacional (com manual interativo de Cadastro) e Nova Academia (Videoaulas + Contrato de Participação).
- **Administração:** Usuários e permissões, Configurações e Central de Integrações (Ileva SGA real + EZ Chat Mock + Ajustes Manuais).

## Como rodar localmente

### 1. Configurar variáveis de ambiente (opcional para integração real Ileva)
Copie `config/.env.example` para `config/.env` e preencha as credenciais da API do Ileva (`ILEVA_APP_KEY`, `ILEVA_USERNAME`, `ILEVA_PASSWORD`).

### 2. Instalar e compilar o frontend
```powershell
npm --prefix frontend install
npm --prefix frontend run build
```

### 3. Iniciar o servidor local
```powershell
python testar_local.py
```
Acesse **`http://127.0.0.1:8081/`**.

### Logins de teste (senha `nova123`)
- `admin` — Diretoria (acesso total)
- `cadastro` — Gerente (RBAC restrito a Cadastro + Painel/Docs/Academia)
- `sinistro` — Supervisor (RBAC restrito a Sinistro + Painel/Docs)
