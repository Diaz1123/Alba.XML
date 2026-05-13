import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  LayoutDashboard,
  Link as LinkIcon,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  UsersRound,
  X,
} from 'lucide-react';

type EffortSize = 'XS' | 'S' | 'M' | 'L' | 'XL';
type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';
type ViewMode = 'select' | 'coordinator' | 'leader';
type PeriodFilter = 'today' | 'week' | 'all';

interface Coordinator {
  id: string;
  name: string;
  role: string;
  accent: string;
}

interface Technician {
  id: string;
  coordinatorId: string;
  name: string;
  role: string;
  email: string;
  specialty: string;
  capacityHours: number;
}

interface Task {
  id: string;
  coordinatorId: string;
  technicianId: string;
  project: string;
  activity: string;
  activeCollabUrl: string;
  effort: EffortSize;
  estimatedHours: number;
  actualHours: number | null;
  status: TaskStatus;
  date: string;
  dueDate: string;
  notes: string;
}

const STORAGE_KEY = 'escire_micromanagement_workspace_v2';
const WORKSPACE_SCHEMA_VERSION = 1;

interface WorkspaceSnapshot {
  version: number;
  exportedAt: string;
  selectedCoordinatorId: string;
  technicians: Technician[];
  tasks: Task[];
}

const EFFORT: Record<EffortSize, { label: string; points: number; color: string; bg: string; text: string }> = {
  XS: { label: 'Muy bajo', points: 1, color: '#10b981', bg: '#d1fae5', text: '#065f46' },
  S: { label: 'Bajo', points: 2, color: '#3b82f6', bg: '#dbeafe', text: '#1e40af' },
  M: { label: 'Medio', points: 3, color: '#f59e0b', bg: '#fef3c7', text: '#92400e' },
  L: { label: 'Alto', points: 5, color: '#ef4444', bg: '#fee2e2', text: '#991b1b' },
  XL: { label: 'Crítico', points: 8, color: '#8b5cf6', bg: '#ede9fe', text: '#5b21b6' },
};

const STATUS: Record<TaskStatus, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  pending: { label: 'Pendiente', icon: <Clock3 className="h-3.5 w-3.5" />, color: '#64748b', bg: '#f1f5f9' },
  in_progress: { label: 'En curso', icon: <Activity className="h-3.5 w-3.5" />, color: '#2563eb', bg: '#dbeafe' },
  completed: { label: 'Completada', icon: <CheckCircle2 className="h-3.5 w-3.5" />, color: '#059669', bg: '#d1fae5' },
  blocked: { label: 'Bloqueada', icon: <AlertTriangle className="h-3.5 w-3.5" />, color: '#dc2626', bg: '#fee2e2' },
};

const DEFAULT_COORDINATORS: Coordinator[] = [
  { id: 'ana-garcia', name: 'Ana García', role: 'Coordinación editorial', accent: '#2563eb' },
  { id: 'carlos-lopez', name: 'Carlos López', role: 'Producción XML', accent: '#7c3aed' },
  { id: 'maria-sanchez', name: 'María Sánchez', role: 'Calidad y QA', accent: '#059669' },
  { id: 'luis-rodriguez', name: 'Luis Rodríguez', role: 'Soporte técnico', accent: '#ea580c' },
];

const SAMPLE_TECHNICIANS: Technician[] = [
  { id: 'tech-1', coordinatorId: 'ana-garcia', name: 'Paula Ríos', role: 'Marcadora JATS', email: 'paula.rios@escire.mx', specialty: 'SciELO SPS', capacityHours: 30 },
  { id: 'tech-2', coordinatorId: 'ana-garcia', name: 'Diego Vera', role: 'Corrector técnico', email: 'diego.vera@escire.mx', specialty: 'Normalización', capacityHours: 24 },
  { id: 'tech-3', coordinatorId: 'carlos-lopez', name: 'Renata Solís', role: 'XML specialist', email: 'renata.solis@escire.mx', specialty: 'Validación XML', capacityHours: 32 },
];

const todayStr = () => new Date().toISOString().split('T')[0];

const formatDate = (date: string) => {
  if (!date) return 'Sin fecha';
  return new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short' }).format(new Date(`${date}T12:00:00`));
};

const weekDates = () => {
  const d = new Date();
  const day = d.getDay() || 7;
  const mon = new Date(d);
  mon.setDate(d.getDate() - day + 1);
  return Array.from({ length: 7 }, (_, i) => {
    const dd = new Date(mon);
    dd.setDate(mon.getDate() + i);
    return dd.toISOString().split('T')[0];
  });
};

const createId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;

const normalizeUrl = (url: string) => {
  const clean = url.trim();
  if (!clean) return '';
  return /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
};

const isValidUrl = (url: string) => {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(normalizeUrl(url));
    return ['http:', 'https:'].includes(parsed.protocol);
  } catch {
    return false;
  }
};

const isWorkspaceSnapshot = (value: unknown): value is WorkspaceSnapshot => {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<WorkspaceSnapshot>;
  return Array.isArray(candidate.technicians) && Array.isArray(candidate.tasks);
};

const getInitials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'ES';

const EmptyState = ({ icon, title, subtitle, action }: { icon: React.ReactNode; title: string; subtitle: string; action?: React.ReactNode }) => (
  <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center shadow-sm">
    <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">{icon}</div>
    <h3 className="text-lg font-bold text-slate-900">{title}</h3>
    <p className="mx-auto mt-2 max-w-xl text-sm text-slate-500">{subtitle}</p>
    {action && <div className="mt-6 flex justify-center">{action}</div>}
  </div>
);

const EffortPill = ({ size }: { size: EffortSize }) => (
  <span
    className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-black"
    style={{ background: EFFORT[size].bg, color: EFFORT[size].text, border: `1px solid ${EFFORT[size].color}44` }}
    title={`${EFFORT[size].label} · ${EFFORT[size].points} pts`}
  >
    {size}
  </span>
);

const StatusBadge = ({ status }: { status: TaskStatus }) => (
  <span
    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
    style={{ background: STATUS[status].bg, color: STATUS[status].color }}
  >
    {STATUS[status].icon}
    {STATUS[status].label}
  </span>
);

const MetricCard = ({ label, value, hint, icon, tone = 'slate' }: { label: string; value: string | number; hint?: string; icon: React.ReactNode; tone?: 'slate' | 'blue' | 'emerald' | 'amber' | 'violet' | 'rose' }) => {
  const tones = {
    slate: 'bg-slate-50 text-slate-700 ring-slate-200',
    blue: 'bg-blue-50 text-blue-700 ring-blue-200',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-700 ring-amber-200',
    violet: 'bg-violet-50 text-violet-700 ring-violet-200',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200',
  };

  return (
    <div className="rounded-3xl border border-white/70 bg-white p-5 shadow-sm shadow-slate-200/60">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-tight text-slate-950">{value}</p>
          {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
        </div>
        <div className={`rounded-2xl p-3 ring-1 ${tones[tone]}`}>{icon}</div>
      </div>
    </div>
  );
};

const CoordinatorSelector = ({ coordinators, technicians, tasks, notice, onSelect, onLeaderView, onExport, onImport }: {
  coordinators: Coordinator[];
  technicians: Technician[];
  tasks: Task[];
  notice?: string;
  onSelect: (id: string) => void;
  onLeaderView: () => void;
  onExport: () => void;
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) => {
  const totalOpen = tasks.filter(task => task.status !== 'completed').length;

  return (
    <main className="min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="absolute inset-0 opacity-70" style={{ background: 'radial-gradient(circle at 15% 10%, #2563eb55 0, transparent 30%), radial-gradient(circle at 85% 25%, #7c3aed55 0, transparent 28%), linear-gradient(135deg, #07111f 0%, #0f172a 55%, #111827 100%)' }} />
      <section className="relative mx-auto flex min-h-screen max-w-7xl flex-col px-5 py-8 sm:px-8 lg:px-10">
        <nav className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-blue-700 shadow-xl shadow-blue-950/30">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xl font-black tracking-tight">eScire PM</p>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-blue-200">Teams workspace</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20">
              <Upload className="h-4 w-4" />
              Importar respaldo
              <input type="file" accept="application/json,.json" onChange={onImport} className="hidden" />
            </label>
            <button onClick={onExport} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20">
              <Download className="h-4 w-4" />
              Exportar
            </button>
            <button onClick={onLeaderView} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20">
              <LayoutDashboard className="h-4 w-4" />
              Ver tablero global
            </button>
          </div>
        </nav>

        {notice && (
          <div className="mt-6 rounded-2xl border border-emerald-300/30 bg-emerald-500/15 px-4 py-3 text-sm font-bold text-emerald-50">
            {notice}
          </div>
        )}

        <div className="grid flex-1 items-center gap-10 py-12 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-300/30 bg-blue-500/15 px-4 py-2 text-sm font-bold text-blue-100">
              <ShieldCheck className="h-4 w-4" />
              Diseñado para coordinación diaria en eScire
            </span>
            <h1 className="mt-6 max-w-2xl text-5xl font-black leading-[0.95] tracking-tight sm:text-6xl">
              Elige tu coordinador y opera tu célula técnica.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-300">
              Cada coordinador puede registrar su equipo, asignar actividades, vincular ActiveCollab y controlar tiempos previstos vs. reales. Exporta un respaldo JSON para compartir el avance en el canal de Teams o importarlo en otro equipo.
            </p>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-3">
              <div className="rounded-3xl border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-3xl font-black">{coordinators.length}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-300">Coordinadores</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-3xl font-black">{technicians.length}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-300">Técnicos</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/10 p-4 backdrop-blur">
                <p className="text-3xl font-black">{totalOpen}</p>
                <p className="mt-1 text-xs font-bold uppercase tracking-wider text-slate-300">Abiertas</p>
              </div>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/15 bg-white/10 p-4 shadow-2xl shadow-blue-950/30 backdrop-blur-xl sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-black uppercase tracking-[0.18em] text-blue-200">Primer paso</p>
                <h2 className="mt-1 text-2xl font-black">¿Quién usará la plataforma?</h2>
              </div>
              <UsersRound className="h-8 w-8 text-blue-200" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {coordinators.map(coordinator => {
                const teamSize = technicians.filter(tech => tech.coordinatorId === coordinator.id).length;
                const openTasks = tasks.filter(task => task.coordinatorId === coordinator.id && task.status !== 'completed').length;
                return (
                  <button
                    key={coordinator.id}
                    onClick={() => onSelect(coordinator.id)}
                    className="group rounded-3xl border border-white/10 bg-white p-5 text-left text-slate-900 shadow-lg shadow-slate-950/10 transition hover:-translate-y-1 hover:shadow-2xl"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-black text-white" style={{ backgroundColor: coordinator.accent }}>
                          {getInitials(coordinator.name)}
                        </div>
                        <div>
                          <p className="font-black">{coordinator.name}</p>
                          <p className="text-sm text-slate-500">{coordinator.role}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-5 w-5 text-slate-300 transition group-hover:translate-x-1 group-hover:text-blue-600" />
                    </div>
                    <div className="mt-5 flex gap-2 text-xs font-bold text-slate-500">
                      <span className="rounded-full bg-slate-100 px-3 py-1">{teamSize} técnicos</span>
                      <span className="rounded-full bg-blue-50 px-3 py-1 text-blue-700">{openTasks} abiertas</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
};

const TeamMemberForm = ({ onAdd, onCancel }: { onAdd: (technician: Omit<Technician, 'id' | 'coordinatorId'>) => void; onCancel: () => void }) => {
  const [form, setForm] = useState({ name: '', role: '', email: '', specialty: '', capacityHours: '30' });
  const canSubmit = form.name.trim() && form.role.trim();

  return (
    <div className="rounded-3xl border border-blue-100 bg-blue-50/70 p-5">
      <div className="grid gap-4 md:grid-cols-2">
        <FormInput label="Nombre del técnico *" value={form.name} onChange={value => setForm(prev => ({ ...prev, name: value }))} placeholder="Ej. Valeria Gómez" />
        <FormInput label="Rol *" value={form.role} onChange={value => setForm(prev => ({ ...prev, role: value }))} placeholder="Ej. Marcador XML" />
        <FormInput label="Correo eScire" type="email" value={form.email} onChange={value => setForm(prev => ({ ...prev, email: value }))} placeholder="nombre@escire.mx" />
        <FormInput label="Especialidad" value={form.specialty} onChange={value => setForm(prev => ({ ...prev, specialty: value }))} placeholder="SciELO, QA, DOI..." />
        <FormInput label="Capacidad semanal (h)" type="number" value={form.capacityHours} onChange={value => setForm(prev => ({ ...prev, capacityHours: value }))} placeholder="30" />
      </div>
      <div className="mt-5 flex justify-end gap-3">
        <button onClick={onCancel} className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-50">Cancelar</button>
        <button
          onClick={() => canSubmit && onAdd({ ...form, capacityHours: Number(form.capacityHours) || 0 })}
          disabled={!canSubmit}
          className="rounded-2xl bg-blue-600 px-5 py-2 text-sm font-black text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        >
          Guardar técnico
        </button>
      </div>
    </div>
  );
};

const TaskForm = ({ technicians, onSubmit, onCancel }: {
  technicians: Technician[];
  onSubmit: (task: Omit<Task, 'id' | 'coordinatorId' | 'status' | 'actualHours' | 'date'>) => void;
  onCancel: () => void;
}) => {
  const [form, setForm] = useState({
    technicianId: technicians[0]?.id || '',
    project: '',
    activity: '',
    activeCollabUrl: '',
    effort: 'M' as EffortSize,
    estimatedHours: '',
    dueDate: todayStr(),
    notes: '',
  });
  const [urlTouched, setUrlTouched] = useState(false);
  const urlOk = isValidUrl(form.activeCollabUrl);
  const canSubmit = form.technicianId && form.project.trim() && form.activity.trim() && Number(form.estimatedHours) > 0 && urlOk;

  return (
    <div className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/70">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-500">Nueva actividad</p>
          <h3 className="text-xl font-black text-slate-950">Asignación técnica trazable</h3>
        </div>
        <button onClick={onCancel} className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-5 w-5" /></button>
      </div>
      {technicians.length === 0 ? (
        <EmptyState icon={<UserPlus className="h-7 w-7" />} title="Primero registra a tu equipo" subtitle="Para asignar una actividad necesitas al menos una persona técnica vinculada a tu coordinación." />
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Responsable técnico *</span>
              <select value={form.technicianId} onChange={event => setForm(prev => ({ ...prev, technicianId: event.target.value }))} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none ring-blue-500/20 transition focus:border-blue-500 focus:ring-4">
                {technicians.map(tech => <option key={tech.id} value={tech.id}>{tech.name} · {tech.role}</option>)}
              </select>
            </label>
            <FormInput label="Proyecto *" value={form.project} onChange={value => setForm(prev => ({ ...prev, project: value }))} placeholder="Ej. Revista Salud Pública · Vol. 18" />
            <div className="lg:col-span-2">
              <FormInput label="Actividad declarada *" value={form.activity} onChange={value => setForm(prev => ({ ...prev, activity: value }))} placeholder="Ej. Marcación JATS de artículo original y validación inicial" />
            </div>
            <label className="block lg:col-span-2">
              <span className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-500"><LinkIcon className="h-3.5 w-3.5" /> URL de ActiveCollab</span>
              <input
                value={form.activeCollabUrl}
                onBlur={() => setUrlTouched(true)}
                onChange={event => setForm(prev => ({ ...prev, activeCollabUrl: event.target.value }))}
                placeholder="https://activecollab.com/..."
                className={`w-full rounded-2xl border bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none ring-blue-500/20 transition focus:ring-4 ${!urlOk && urlTouched ? 'border-rose-400 focus:border-rose-500' : 'border-slate-200 focus:border-blue-500'}`}
              />
              {!urlOk && urlTouched && <span className="mt-2 block text-xs font-bold text-rose-600">Ingresa una URL válida de ActiveCollab.</span>}
            </label>
            <div>
              <span className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">Esfuerzo</span>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(EFFORT) as EffortSize[]).map(size => (
                  <button
                    key={size}
                    onClick={() => setForm(prev => ({ ...prev, effort: size }))}
                    className="rounded-full px-4 py-2 text-sm font-black transition"
                    style={{ background: form.effort === size ? EFFORT[size].bg : '#f8fafc', color: form.effort === size ? EFFORT[size].text : '#64748b', border: `2px solid ${form.effort === size ? EFFORT[size].color : '#e2e8f0'}` }}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
            <FormInput label="Tiempo previsto (h) *" type="number" value={form.estimatedHours} onChange={value => setForm(prev => ({ ...prev, estimatedHours: value }))} placeholder="Ej. 3.5" />
            <FormInput label="Fecha compromiso" type="date" value={form.dueDate} onChange={value => setForm(prev => ({ ...prev, dueDate: value }))} />
            <div className="lg:col-span-2">
              <FormInput label="Notas operativas" value={form.notes} onChange={value => setForm(prev => ({ ...prev, notes: value }))} placeholder="Dependencias, criterios de aceptación, comentarios de Teams..." />
            </div>
          </div>
          <div className="mt-6 flex flex-col justify-end gap-3 sm:flex-row">
            <button onClick={onCancel} className="rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-600 hover:bg-slate-50">Cancelar</button>
            <button
              onClick={() => canSubmit && onSubmit({ ...form, activeCollabUrl: normalizeUrl(form.activeCollabUrl), estimatedHours: Number(form.estimatedHours), dueDate: form.dueDate || todayStr() })}
              disabled={!canSubmit}
              className="rounded-2xl bg-slate-950 px-6 py-3 text-sm font-black text-white shadow-xl shadow-slate-900/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              Guardar actividad
            </button>
          </div>
        </>
      )}
    </div>
  );
};

const FormInput = ({ label, value, onChange, placeholder, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) => (
  <label className="block">
    <span className="mb-2 block text-xs font-black uppercase tracking-wider text-slate-500">{label}</span>
    <input
      type={type}
      value={value}
      onChange={event => onChange(event.target.value)}
      placeholder={placeholder}
      min={type === 'number' ? '0' : undefined}
      step={type === 'number' ? '0.5' : undefined}
      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none ring-blue-500/20 transition placeholder:text-slate-300 focus:border-blue-500 focus:ring-4"
    />
  </label>
);

const TaskCard = ({ task, technician, onUpdate, onDelete }: { key?: React.Key; task: Task; technician?: Technician; onUpdate: (id: string, update: Partial<Task>) => void; onDelete: (id: string) => void }) => {
  const [isLogging, setIsLogging] = useState(false);
  const [hours, setHours] = useState(task.actualHours?.toString() || '');
  const efficiency = task.actualHours ? Math.round((task.estimatedHours / task.actualHours) * 100) : null;

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200 hover:shadow-lg hover:shadow-slate-200/70">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-black text-blue-700">{task.project}</span>
            <EffortPill size={task.effort} />
            <StatusBadge status={task.status} />
            {task.activeCollabUrl && (
              <a href={task.activeCollabUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600 transition hover:bg-slate-200">
                ActiveCollab <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <h4 className="text-lg font-black leading-snug text-slate-950">{task.activity}</h4>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5"><UsersRound className="h-4 w-4" /> {technician?.name || 'Sin responsable'}</span>
            <span className="inline-flex items-center gap-1.5"><Clock3 className="h-4 w-4" /> Previsto: <strong className="text-slate-700">{task.estimatedHours}h</strong></span>
            {task.actualHours && <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4" /> Real: <strong className="text-slate-700">{task.actualHours}h</strong></span>}
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> Compromiso: <strong className="text-slate-700">{formatDate(task.dueDate)}</strong></span>
            {efficiency !== null && <span className={`font-black ${efficiency >= 100 ? 'text-emerald-600' : 'text-rose-600'}`}>Eficiencia {efficiency}%</span>}
          </div>
          {task.notes && <p className="mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-500">{task.notes}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2 xl:justify-end">
          {(['pending', 'in_progress', 'blocked'] as TaskStatus[]).filter(status => status !== task.status).map(status => (
            <button key={status} onClick={() => onUpdate(task.id, { status })} className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-black text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
              {STATUS[status].label}
            </button>
          ))}
          {task.status !== 'completed' && <button onClick={() => setIsLogging(!isLogging)} className="rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-black text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700">Registrar cierre</button>}
          <button onClick={() => onDelete(task.id)} className="rounded-full border border-rose-100 bg-rose-50 p-2 text-rose-600 hover:bg-rose-100"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
      {isLogging && (
        <div className="mt-5 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-5">
          <div className="w-40">
            <FormInput label="Tiempo real (h)" type="number" value={hours} onChange={setHours} placeholder="2.5" />
          </div>
          <button
            onClick={() => {
              const actualHours = Number(hours);
              if (actualHours > 0) {
                onUpdate(task.id, { actualHours, status: 'completed' });
                setIsLogging(false);
              }
            }}
            className="mb-0.5 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-black text-white hover:bg-emerald-700"
          >
            Confirmar completada
          </button>
        </div>
      )}
    </article>
  );
};

const CoordinatorWorkspace = ({ coordinator, technicians, tasks, notice, onBack, onLeaderView, onExport, onImport, onAddTechnician, onDeleteTechnician, onAddTask, onUpdateTask, onDeleteTask }: {
  coordinator: Coordinator;
  technicians: Technician[];
  tasks: Task[];
  notice?: string;
  onBack: () => void;
  onLeaderView: () => void;
  onExport: () => void;
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onAddTechnician: (technician: Omit<Technician, 'id' | 'coordinatorId'>) => void;
  onDeleteTechnician: (id: string) => void;
  onAddTask: (task: Omit<Task, 'id' | 'coordinatorId' | 'status' | 'actualHours' | 'date'>) => void;
  onUpdateTask: (id: string, update: Partial<Task>) => void;
  onDeleteTask: (id: string) => void;
}) => {
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [period, setPeriod] = useState<PeriodFilter>('week');
  const [query, setQuery] = useState('');

  const periodTasks = useMemo(() => {
    const dates = weekDates();
    return tasks.filter(task => {
      const inPeriod = period === 'today' ? task.date === todayStr() : period === 'week' ? dates.includes(task.date) : true;
      const inQuery = !query.trim() || `${task.project} ${task.activity} ${task.notes}`.toLowerCase().includes(query.toLowerCase());
      return inPeriod && inQuery;
    });
  }, [tasks, period, query]);

  const stats = useMemo(() => {
    const estimated = periodTasks.reduce((sum, task) => sum + task.estimatedHours, 0);
    const actual = periodTasks.reduce((sum, task) => sum + (task.actualHours || 0), 0);
    const capacity = technicians.reduce((sum, tech) => sum + tech.capacityHours, 0);
    return {
      total: periodTasks.length,
      completed: periodTasks.filter(task => task.status === 'completed').length,
      blocked: periodTasks.filter(task => task.status === 'blocked').length,
      effort: periodTasks.reduce((sum, task) => sum + EFFORT[task.effort].points, 0),
      estimated,
      actual,
      capacity,
      efficiency: actual > 0 ? Math.round((estimated / actual) * 100) : null,
    };
  }, [periodTasks, technicians]);

  return (
    <AppShell coordinator={coordinator} notice={notice} onBack={onBack} onLeaderView={onLeaderView} onExport={onExport} onImport={onImport}>
      <section className="mb-8 overflow-hidden rounded-[2rem] bg-slate-950 p-6 text-white shadow-2xl shadow-slate-300/50 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.22em] text-blue-300">Panel de coordinación</p>
            <h1 className="mt-3 text-4xl font-black tracking-tight">Hola, {coordinator.name.split(' ')[0]} 👋</h1>
            <p className="mt-3 max-w-3xl text-slate-300">Registra tu equipo técnico, asigna microactividades y conserva trazabilidad directa con ActiveCollab.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={() => setShowMemberForm(true)} className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:-translate-y-0.5">
              <UserPlus className="h-4 w-4" /> Agregar técnico
            </button>
            <button onClick={() => setShowTaskForm(true)} className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-4 py-3 text-sm font-black text-white shadow-lg shadow-blue-700/30 transition hover:-translate-y-0.5 hover:bg-blue-500">
              <Plus className="h-4 w-4" /> Nueva actividad
            </button>
          </div>
        </div>
      </section>

      <section className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <MetricCard label="Actividades" value={stats.total} hint={`${stats.completed} completadas`} icon={<BriefcaseBusiness className="h-5 w-5" />} tone="blue" />
        <MetricCard label="Equipo" value={technicians.length} hint={`${stats.capacity}h capacidad semanal`} icon={<UsersRound className="h-5 w-5" />} tone="violet" />
        <MetricCard label="Esfuerzo" value={stats.effort} hint="puntos acumulados" icon={<BarChart3 className="h-5 w-5" />} tone="amber" />
        <MetricCard label="Horas" value={`${stats.estimated}h`} hint={stats.actual ? `${stats.actual}h reales` : 'sin reales'} icon={<Clock3 className="h-5 w-5" />} tone="slate" />
        <MetricCard label="Riesgo" value={stats.blocked} hint={stats.blocked ? 'requiere atención' : 'sin bloqueos'} icon={<AlertTriangle className="h-5 w-5" />} tone={stats.blocked ? 'rose' : 'emerald'} />
      </section>

      <section className="mb-6 rounded-[2rem] border border-blue-100 bg-blue-50 p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.18em] text-blue-600">Listo para Teams</p>
            <h2 className="text-xl font-black text-slate-950">Comparte el workspace operativo con eScire</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">Exporta un respaldo JSON y publícalo en el canal de Teams. Cualquier coordinador puede importarlo para continuar con la misma lista de técnicos, actividades y enlaces de ActiveCollab.</p>
          </div>
          <button onClick={onExport} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-blue-600/20 hover:bg-blue-700">
            <Download className="h-4 w-4" />
            Exportar respaldo
          </button>
        </div>
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-[0.85fr_1.15fr]">
        <section className="rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.18em] text-slate-400">Equipo técnico</p>
              <h2 className="text-xl font-black text-slate-950">Personas bajo tu coordinación</h2>
            </div>
            <button onClick={() => setShowMemberForm(!showMemberForm)} className="rounded-full bg-slate-100 p-2 text-slate-600 hover:bg-blue-50 hover:text-blue-700"><Plus className="h-5 w-5" /></button>
          </div>
          {showMemberForm && <div className="mb-4"><TeamMemberForm onAdd={onAddTechnician} onCancel={() => setShowMemberForm(false)} /></div>}
          {technicians.length === 0 ? (
            <EmptyState icon={<UsersRound className="h-7 w-7" />} title="Aún no hay técnicos" subtitle="Agrega a las personas de tu equipo para poder asignar actividades y medir carga." />
          ) : (
            <div className="space-y-3">
              {technicians.map(tech => {
                const assigned = tasks.filter(task => task.technicianId === tech.id && task.status !== 'completed');
                const load = assigned.reduce((sum, task) => sum + task.estimatedHours, 0);
                const pct = tech.capacityHours ? Math.min(100, Math.round((load / tech.capacityHours) * 100)) : 0;
                return (
                  <div key={tech.id} className="rounded-3xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-sm font-black text-slate-700 shadow-sm">{getInitials(tech.name)}</div>
                        <div className="min-w-0">
                          <p className="font-black text-slate-950">{tech.name}</p>
                          <p className="truncate text-sm text-slate-500">{tech.role} · {tech.specialty || 'Sin especialidad'}</p>
                          {tech.email && <p className="truncate text-xs font-semibold text-blue-600">{tech.email}</p>}
                        </div>
                      </div>
                      <button onClick={() => onDeleteTechnician(tech.id)} className="rounded-full p-2 text-slate-300 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button>
                    </div>
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs font-bold text-slate-500"><span>Carga abierta</span><span>{load}h / {tech.capacityHours}h</span></div>
                      <div className="h-2 overflow-hidden rounded-full bg-white"><div className={`h-full rounded-full ${pct > 85 ? 'bg-rose-500' : pct > 60 ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${pct}%` }} /></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="space-y-4">
          <div className="rounded-[2rem] border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar por proyecto, actividad o nota..." className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-semibold outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10" />
              </div>
              <div className="flex rounded-2xl bg-slate-100 p-1">
                {([['today', 'Hoy'], ['week', 'Semana'], ['all', 'Todo']] as [PeriodFilter, string][]).map(([value, label]) => (
                  <button key={value} onClick={() => setPeriod(value)} className={`rounded-xl px-4 py-2 text-sm font-black transition ${period === value ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>{label}</button>
                ))}
              </div>
            </div>
          </div>

          {showTaskForm && <TaskForm technicians={technicians} onSubmit={task => { onAddTask(task); setShowTaskForm(false); }} onCancel={() => setShowTaskForm(false)} />}

          {periodTasks.length === 0 ? (
            <EmptyState
              icon={<BriefcaseBusiness className="h-7 w-7" />}
              title="Sin actividades en esta vista"
              subtitle="Crea una nueva actividad vinculada a ActiveCollab para iniciar el seguimiento operativo."
              action={<button onClick={() => setShowTaskForm(true)} className="rounded-2xl bg-blue-600 px-5 py-3 text-sm font-black text-white hover:bg-blue-700">Nueva actividad</button>}
            />
          ) : (
            <div className="space-y-3">
              {periodTasks.sort((a, b) => b.date.localeCompare(a.date)).map(task => (
                <TaskCard key={task.id} task={task} technician={technicians.find(tech => tech.id === task.technicianId)} onUpdate={onUpdateTask} onDelete={onDeleteTask} />
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};

const LeaderDashboard = ({ coordinators, technicians, tasks, notice, onBack, onExport, onImport }: {
  coordinators: Coordinator[];
  technicians: Technician[];
  tasks: Task[];
  notice?: string;
  onBack: () => void;
  onExport: () => void;
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('week');
  const dates = weekDates();
  const filtered = tasks.filter(task => period === 'today' ? task.date === todayStr() : period === 'week' ? dates.includes(task.date) : true);
  const estimated = filtered.reduce((sum, task) => sum + task.estimatedHours, 0);
  const actual = filtered.reduce((sum, task) => sum + (task.actualHours || 0), 0);
  const efficiency = actual ? Math.round((estimated / actual) * 100) : null;
  const maxTasks = Math.max(1, ...coordinators.map(coord => filtered.filter(task => task.coordinatorId === coord.id).length));

  return (
    <AppShell notice={notice} onBack={onBack} onExport={onExport} onImport={onImport}>
      <section className="mb-8 rounded-[2rem] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="text-sm font-black uppercase tracking-[0.22em] text-blue-500">Vista global</p>
            <h1 className="mt-2 text-4xl font-black tracking-tight text-slate-950">Pulso operativo eScire</h1>
            <p className="mt-3 max-w-3xl text-slate-500">Resumen de carga, avances, eficiencia y trazabilidad ActiveCollab por coordinación.</p>
          </div>
          <div className="flex rounded-2xl bg-slate-100 p-1">
            {([['today', 'Hoy'], ['week', 'Semana'], ['all', 'Todo']] as [PeriodFilter, string][]).map(([value, label]) => (
              <button key={value} onClick={() => setPeriod(value)} className={`rounded-xl px-4 py-2 text-sm font-black transition ${period === value ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-500 hover:text-slate-900'}`}>{label}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="mb-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Actividades" value={filtered.length} hint={`${filtered.filter(task => task.status === 'completed').length} completadas`} icon={<BriefcaseBusiness className="h-5 w-5" />} tone="blue" />
        <MetricCard label="Técnicos" value={technicians.length} hint="registrados por coordinadores" icon={<UsersRound className="h-5 w-5" />} tone="violet" />
        <MetricCard label="Horas previstas" value={`${estimated}h`} hint={actual ? `${actual}h reales` : 'pendiente de cierres'} icon={<Clock3 className="h-5 w-5" />} tone="amber" />
        <MetricCard label="Eficiencia" value={efficiency ? `${efficiency}%` : '—'} hint={efficiency ? (efficiency >= 100 ? 'dentro de estimado' : 'rebasando estimado') : 'sin datos reales'} icon={<BarChart3 className="h-5 w-5" />} tone={efficiency && efficiency < 100 ? 'rose' : 'emerald'} />
      </section>

      <section className="mb-6 grid gap-6 xl:grid-cols-2">
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-black text-slate-950">Carga por coordinador</h2>
          <div className="mt-6 space-y-5">
            {coordinators.map(coord => {
              const coordTasks = filtered.filter(task => task.coordinatorId === coord.id);
              const done = coordTasks.filter(task => task.status === 'completed').length;
              const pct = Math.round((coordTasks.length / maxTasks) * 100);
              return (
                <div key={coord.id}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span className="font-black text-slate-800">{coord.name}</span>
                    <span className="font-bold text-slate-500">{coordTasks.length} act. · {done} listas</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: coord.accent }} /></div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="rounded-[2rem] border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-black text-slate-950">Trazabilidad ActiveCollab</h2>
          <div className="mt-6 space-y-4">
            {filtered.slice(0, 6).map(task => (
              <div key={task.id} className="flex items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4">
                <div className="min-w-0">
                  <p className="truncate font-black text-slate-900">{task.activity}</p>
                  <p className="text-sm text-slate-500">{coordinators.find(coord => coord.id === task.coordinatorId)?.name} · {task.project}</p>
                </div>
                {task.activeCollabUrl ? <a href={task.activeCollabUrl} target="_blank" rel="noreferrer" className="shrink-0 rounded-full bg-blue-600 p-2 text-white hover:bg-blue-700"><ExternalLink className="h-4 w-4" /></a> : <span className="text-xs font-bold text-slate-400">Sin URL</span>}
              </div>
            ))}
            {filtered.length === 0 && <EmptyState icon={<LinkIcon className="h-7 w-7" />} title="Sin enlaces aún" subtitle="Cuando los coordinadores registren actividades aparecerán sus vínculos de ActiveCollab." />}
          </div>
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-6">
          <h2 className="text-xl font-black text-slate-950">Todas las actividades</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-black uppercase tracking-wider text-slate-400">
              <tr>
                {['Coordinador', 'Técnico', 'Proyecto', 'Actividad', 'ActiveCollab', 'Estado', 'Previsto', 'Real', 'Fecha'].map(header => <th key={header} className="px-5 py-4">{header}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(task => (
                <tr key={task.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 font-bold text-slate-800">{coordinators.find(coord => coord.id === task.coordinatorId)?.name}</td>
                  <td className="px-5 py-4 text-slate-500">{technicians.find(tech => tech.id === task.technicianId)?.name || '—'}</td>
                  <td className="px-5 py-4 font-bold text-blue-700">{task.project}</td>
                  <td className="max-w-xs truncate px-5 py-4 text-slate-600">{task.activity}</td>
                  <td className="px-5 py-4">{task.activeCollabUrl ? <a href={task.activeCollabUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-black text-blue-600">Abrir <ExternalLink className="h-3 w-3" /></a> : '—'}</td>
                  <td className="px-5 py-4"><StatusBadge status={task.status} /></td>
                  <td className="px-5 py-4 text-slate-500">{task.estimatedHours}h</td>
                  <td className="px-5 py-4 text-slate-500">{task.actualHours ? `${task.actualHours}h` : '—'}</td>
                  <td className="px-5 py-4 text-slate-500">{formatDate(task.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && <div className="p-8"><EmptyState icon={<BriefcaseBusiness className="h-7 w-7" />} title="Sin actividades" subtitle="No hay actividades para el período seleccionado." /></div>}
        </div>
      </section>
    </AppShell>
  );
};

const AppShell = ({ children, coordinator, notice, onBack, onLeaderView, onExport, onImport }: {
  children: React.ReactNode;
  coordinator?: Coordinator;
  notice?: string;
  onBack: () => void;
  onLeaderView?: () => void;
  onExport: () => void;
  onImport: (event: React.ChangeEvent<HTMLInputElement>) => void;
}) => (
  <div className="min-h-screen bg-slate-100 text-slate-900">
    <header className="sticky top-0 z-30 border-b border-white/70 bg-white/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <button onClick={onBack} className="flex items-center gap-3 rounded-2xl px-2 py-1 text-left transition hover:bg-slate-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-950 text-white"><Sparkles className="h-5 w-5" /></div>
          <div>
            <p className="font-black leading-5">eScire PM</p>
            <p className="text-xs font-bold text-slate-400">Micromanagement Teams</p>
          </div>
        </button>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {coordinator && <div className="hidden rounded-full bg-slate-100 px-3 py-2 text-sm font-black text-slate-700 sm:block">{coordinator.name}</div>}
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-black text-slate-700 hover:bg-slate-50">
            <Upload className="h-4 w-4" />
            Importar
            <input type="file" accept="application/json,.json" onChange={onImport} className="hidden" />
          </label>
          <button onClick={onExport} className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-black text-slate-700 hover:bg-slate-50">
            <Download className="h-4 w-4" />
            Exportar
          </button>
          {onLeaderView && <button onClick={onLeaderView} className="rounded-2xl bg-slate-950 px-4 py-2.5 text-sm font-black text-white hover:bg-blue-700">Vista global</button>}
        </div>
      </div>
    </header>
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {notice && <div className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">{notice}</div>}
      {children}
    </main>
  </div>
);

const App: React.FC = () => {
  const [mode, setMode] = useState<ViewMode>('select');
  const [selectedCoordinatorId, setSelectedCoordinatorId] = useState(DEFAULT_COORDINATORS[0].id);
  const [coordinators] = useState<Coordinator[]>(DEFAULT_COORDINATORS);
  const [technicians, setTechnicians] = useState<Technician[]>(SAMPLE_TECHNICIANS);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [workspaceNotice, setWorkspaceNotice] = useState('');
  const selectedCoordinator = coordinators.find(coord => coord.id === selectedCoordinatorId) || coordinators[0];

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return;

    try {
      const parsed = JSON.parse(saved) as { technicians?: Technician[]; tasks?: Task[]; selectedCoordinatorId?: string };
      if (parsed.technicians) setTechnicians(parsed.technicians);
      if (parsed.tasks) setTasks(parsed.tasks);
      if (parsed.selectedCoordinatorId) setSelectedCoordinatorId(parsed.selectedCoordinatorId);
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ technicians, tasks, selectedCoordinatorId }));
    } catch {
      // En modo Teams o navegadores con almacenamiento restringido la app continúa operando en memoria.
    }
  }, [technicians, tasks, selectedCoordinatorId]);

  const showNotice = (message: string) => {
    setWorkspaceNotice(message);
    window.setTimeout(() => setWorkspaceNotice(''), 6000);
  };

  const exportWorkspace = () => {
    const snapshot: WorkspaceSnapshot = {
      version: WORKSPACE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      selectedCoordinatorId,
      technicians,
      tasks,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `escire-pm-workspace-${todayStr()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    showNotice('Respaldo exportado. Compártelo en el canal de Teams para que el equipo importe el mismo workspace.');
  };

  const importWorkspace = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!isWorkspaceSnapshot(parsed)) throw new Error('El archivo no corresponde a un respaldo válido de eScire PM.');

      setTechnicians(parsed.technicians);
      setTasks(parsed.tasks);
      if (parsed.selectedCoordinatorId) setSelectedCoordinatorId(parsed.selectedCoordinatorId);
      showNotice(`Respaldo importado: ${parsed.technicians.length} técnicos y ${parsed.tasks.length} actividades disponibles.`);
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'No fue posible importar el respaldo.');
    }
  };

  const coordinatorTechnicians = technicians.filter(tech => tech.coordinatorId === selectedCoordinator.id);
  const coordinatorTasks = tasks.filter(task => task.coordinatorId === selectedCoordinator.id);

  const addTechnician = (technician: Omit<Technician, 'id' | 'coordinatorId'>) => {
    setTechnicians(prev => [...prev, { ...technician, id: createId(), coordinatorId: selectedCoordinator.id }]);
  };

  const deleteTechnician = (id: string) => {
    setTechnicians(prev => prev.filter(tech => tech.id !== id));
    setTasks(prev => prev.map(task => task.technicianId === id ? { ...task, technicianId: '' } : task));
  };

  const addTask = (task: Omit<Task, 'id' | 'coordinatorId' | 'status' | 'actualHours' | 'date'>) => {
    setTasks(prev => [...prev, { ...task, id: createId(), coordinatorId: selectedCoordinator.id, status: 'in_progress', actualHours: null, date: todayStr() }]);
  };

  const updateTask = (id: string, update: Partial<Task>) => setTasks(prev => prev.map(task => task.id === id ? { ...task, ...update } : task));
  const deleteTask = (id: string) => setTasks(prev => prev.filter(task => task.id !== id));

  if (mode === 'select') {
    return (
      <CoordinatorSelector
        coordinators={coordinators}
        technicians={technicians}
        tasks={tasks}
        notice={workspaceNotice}
        onSelect={id => { setSelectedCoordinatorId(id); setMode('coordinator'); }}
        onLeaderView={() => setMode('leader')}
        onExport={exportWorkspace}
        onImport={importWorkspace}
      />
    );
  }

  if (mode === 'leader') {
    return <LeaderDashboard coordinators={coordinators} technicians={technicians} tasks={tasks} notice={workspaceNotice} onBack={() => setMode('select')} onExport={exportWorkspace} onImport={importWorkspace} />;
  }

  return (
    <CoordinatorWorkspace
      coordinator={selectedCoordinator}
      technicians={coordinatorTechnicians}
      tasks={coordinatorTasks}
      notice={workspaceNotice}
      onBack={() => setMode('select')}
      onLeaderView={() => setMode('leader')}
      onExport={exportWorkspace}
      onImport={importWorkspace}
      onAddTechnician={addTechnician}
      onDeleteTechnician={deleteTechnician}
      onAddTask={addTask}
      onUpdateTask={updateTask}
      onDeleteTask={deleteTask}
    />
  );
};

export default App;
