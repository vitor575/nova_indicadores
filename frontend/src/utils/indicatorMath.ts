import type { Indicator } from '../types/results';

export const MONTH_LABELS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
export const MONTH_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
export const AVAILABLE_YEARS = Array.from({ length: 13 }, (_, idx) => 2025 + idx);

export function formatValue(value: number | string | null | undefined, unit: string): string {
  if (value === null || value === undefined || value === '') return '—';
  if (unit === 'qualitativo' || typeof value === 'string') return String(value);
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value);
  if (unit === 'R$') {
    return num.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 });
  }
  const formatted = num.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  if (unit === '%') return `${formatted}%`;
  return unit ? `${formatted} ${unit}` : formatted;
}

export function formatDuration(seconds: number | null | undefined): string {
  const n = Math.max(0, Math.round(Number(seconds) || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function calcAchievement(ind: Pick<Indicator, 'direction' | 'actual' | 'target'>): number | null {
  if (ind.direction === 'qualitative') return null;
  if (ind.actual === null || ind.actual === undefined || ind.actual === '') return null;
  const actual = Number(ind.actual);
  const target = Number(ind.target);
  if (!Number.isFinite(actual) || !Number.isFinite(target)) return null;
  if (target === 0) {
    return ind.direction === 'lower' ? (actual === 0 ? 100 : 0) : null;
  }
  if (ind.direction === 'lower') {
    return actual === 0 ? 100 : Math.min(999, (target / actual) * 100);
  }
  return Math.min(999, (actual / target) * 100);
}

export function suggestedActionPlan(ind: Indicator, pct: number | null): string {
  const n = ind.name.toLowerCase();
  const d = ind.department;
  if (pct === null) {
    return 'Aguardando lançamento do resultado real para gerar recomendação baseada no desvio apurado.';
  }
  if (pct >= 100) {
    return 'Meta alcançada. Manter o padrão operacional, documentar boas práticas e monitorar semanalmente.';
  }
  if (d === 'Retenção') {
    if (n.includes('fila')) return 'Revisar escala por faixa horária, redistribuir filas e criar alerta para espera acima de 2 minutos.';
    if (n.includes('churn')) return 'Classificar cancelamentos por motivo, acionar preventivamente associados em risco e revisar semanalmente.';
    if (n.includes('retenção')) return 'Implantar régua preventiva de relacionamento e contato proativo antes do pedido de cancelamento.';
    return 'Analisar avaliações negativas, identificar causas recorrentes e realizar monitorias com devolutiva individual.';
  }
  if (d === 'Marketing') {
    if (n.includes('crescimento')) return 'Executar calendário editorial, ampliar conteúdos orgânicos e testar vídeos curtos com revisão semanal.';
    if (n.includes('engajamento')) return 'Testar novos formatos/horários, reforçar chamadas para interação e responder comentários rapidamente.';
    if (n.includes('roas')) return 'Revisar segmentação e criativos, pausar anúncios de baixo retorno e realocar verba para campanhas eficientes.';
    return 'Desdobrar o calendário em entregas semanais com responsáveis, prazos e revisão de pauta.';
  }
  if (d === 'Qualidade') {
    if (n.includes('chat') || n.includes('wehelp')) return 'Auditar atendimentos com notas baixas, reforçar padrões de comunicação e estimular adesão às pesquisas.';
    if (n.includes('fila') || n.includes('ligações')) return 'Revisar escala e distribuição de chamadas, monitorar picos e ativar alertas de fila.';
    if (n.includes('reclame aqui')) return 'Priorizar manifestações por prazo e criticidade, acompanhando diariamente a reputação e o TMA.';
    if (n.includes('blitz')) return 'Realizar calibrações com avaliadores e planos individuais para pontos de maior recorrência.';
    if (n.includes('treinamentos')) return 'Publicar calendário mensal junto às lideranças, registrar presença e medir aplicação prática.';
    if (n.includes('efetividade') || n.includes('reincidência')) return 'Tratar causa raiz das NCs, validar eficácia com evidência e monitorar reincidência no ciclo seguinte.';
  }
  if (n.includes('cobrança') || n.includes('negociação') || n.includes('fideliza')) {
    return 'Segmentar carteira por faixa de atraso, priorizar contatos preventivos e acompanhar promessas de pagamento diariamente.';
  }
  if (n.includes('tempo') || n.includes('fila') || n.includes('etapa')) {
    return 'Mapear gargalos por etapa, redistribuir demandas conforme capacidade e ativar alertas próximos ao prazo.';
  }
  return 'Mapear causas do desvio, definir responsável e prazo no plano de ação e acompanhar semanalmente.';
}

export function indicatorPeriodRecords(
  ind: Indicator,
  year: string,
  startDate: string,
  endDate: string
): { year: string; month: number; value: number }[] {
  const byYear = ind.historyByYear || {};
  const years = year === 'Todos' ? Object.keys(byYear) : [year];
  const out: { year: string; month: number; value: number }[] = [];
  const lo = startDate ? new Date(`${startDate}T00:00:00`) : null;
  const hi = endDate ? new Date(`${endDate}T23:59:59`) : null;

  for (const yr of years) {
    const vals = byYear[yr] || [];
    vals.forEach((v, m) => {
      if (v === null || v === undefined) return;
      const stamp = new Date(Number(yr), m, 1);
      const afterLo =
        !lo ||
        stamp.getFullYear() > lo.getFullYear() ||
        (stamp.getFullYear() === lo.getFullYear() && stamp.getMonth() >= lo.getMonth());
      const beforeHi =
        !hi ||
        stamp.getFullYear() < hi.getFullYear() ||
        (stamp.getFullYear() === hi.getFullYear() && stamp.getMonth() <= hi.getMonth());
      if (afterLo && beforeHi) {
        out.push({ year: yr, month: m, value: Number(v) });
      }
    });
  }
  return out;
}

export function exportIndicatorsCsv(rows: Indicator[], filename = 'nova-results-relatorio.csv'): void {
  const header = ['Departamento', 'Etapa', 'Indicador', 'Meta', 'Resultado', 'Atingimento (%)', 'Falta (%)', 'Status'];
  const lines = rows.map((ind) => {
    const pct = calcAchievement(ind);
    const status = pct === null ? 'Sem resultado' : pct >= 100 ? 'Meta alcançada' : 'Em atenção';
    return [
      ind.department,
      ind.stage || '',
      ind.name,
      ind.targetLabel || formatValue(ind.target, ind.unit),
      formatValue(ind.actual, ind.unit),
      pct === null ? '' : pct.toFixed(2),
      pct === null ? '' : Math.max(0, 100 - pct).toFixed(2),
      status,
    ];
  });
  const csv = [header, ...lines]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(';'))
    .join('\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
