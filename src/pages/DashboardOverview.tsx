import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Notiz } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { NotizDialog } from '@/components/dialogs/NotizDialog';
import { NotizViewDialog } from '@/components/dialogs/NotizViewDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertCircle, Plus, Search, StickyNote, Trash2, Calendar, FileText } from 'lucide-react';

// Note card color palette — pastel hues for variety
const NOTE_COLORS = [
  'bg-yellow-50 border-yellow-200',
  'bg-blue-50 border-blue-200',
  'bg-green-50 border-green-200',
  'bg-pink-50 border-pink-200',
  'bg-purple-50 border-purple-200',
  'bg-orange-50 border-orange-200',
];

function getNoteColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return NOTE_COLORS[hash % NOTE_COLORS.length];
}

export default function DashboardOverview() {
  const { notiz, loading, error, fetchAll } = useDashboardData();

  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState<Notiz | null>(null);
  const [editRecord, setEditRecord] = useState<Notiz | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Notiz | null>(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return notiz;
    const q = search.toLowerCase();
    return notiz.filter(n =>
      (n.fields.titel ?? '').toLowerCase().includes(q) ||
      (n.fields.inhalt ?? '').toLowerCase().includes(q)
    );
  }, [notiz, search]);

  // Sort: notes with dates sorted by date desc, undated at end
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      const da = a.fields.datum ?? '';
      const db = b.fields.datum ?? '';
      if (da && db) return db.localeCompare(da);
      if (da) return -1;
      if (db) return 1;
      return 0;
    });
  }, [filtered]);

  const handleCreate = useCallback(async (fields: Notiz['fields']) => {
    await LivingAppsService.createNotizEntry(fields);
    fetchAll();
  }, [fetchAll]);

  const handleEdit = useCallback(async (fields: Notiz['fields']) => {
    if (!editRecord) return;
    await LivingAppsService.updateNotizEntry(editRecord.record_id, fields);
    fetchAll();
  }, [editRecord, fetchAll]);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    await LivingAppsService.deleteNotizEntry(deleteTarget.record_id);
    setDeleteTarget(null);
    fetchAll();
  }, [deleteTarget, fetchAll]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const totalNotes = notiz.length;
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCount = notiz.filter(n => n.fields.datum === todayStr).length;
  const thisWeek = notiz.filter(n => {
    if (!n.fields.datum) return false;
    const d = new Date(n.fields.datum);
    const now = new Date();
    const diff = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff < 7;
  }).length;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Meine Notizen</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {totalNotes === 0
              ? 'Noch keine Notizen'
              : `${totalNotes} Notiz${totalNotes !== 1 ? 'en' : ''}`}
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="shrink-0 gap-2 self-start sm:self-auto">
          <Plus size={16} className="shrink-0" />
          Neue Notiz
        </Button>
      </div>

      {/* Stats strip */}
      {totalNotes > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-card border border-border px-4 py-3">
            <div className="flex items-center gap-2 mb-1">
              <FileText size={14} className="text-muted-foreground shrink-0" />
              <span className="text-xs text-muted-foreground">Gesamt</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{totalNotes}</p>
          </div>
          <div className="rounded-2xl bg-card border border-border px-4 py-3">
            <div className="flex items-center gap-2 mb-1">
              <Calendar size={14} className="text-muted-foreground shrink-0" />
              <span className="text-xs text-muted-foreground">Heute</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{todayCount}</p>
          </div>
          <div className="rounded-2xl bg-card border border-border px-4 py-3">
            <div className="flex items-center gap-2 mb-1">
              <StickyNote size={14} className="text-muted-foreground shrink-0" />
              <span className="text-xs text-muted-foreground">Diese Woche</span>
            </div>
            <p className="text-2xl font-bold text-foreground">{thisWeek}</p>
          </div>
        </div>
      )}

      {/* Search */}
      {totalNotes > 0 && (
        <div className="relative max-w-sm">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Notizen durchsuchen..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
      )}

      {/* Notes grid / wall */}
      {sorted.length === 0 && !search ? (
        <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
          <div className="w-16 h-16 rounded-3xl bg-primary/10 flex items-center justify-center">
            <StickyNote size={28} className="text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-foreground text-lg">Keine Notizen vorhanden</h3>
            <p className="text-sm text-muted-foreground mt-1">Erstelle deine erste Notiz!</p>
          </div>
          <Button onClick={() => setCreateOpen(true)} className="gap-2 mt-2">
            <Plus size={16} />
            Erste Notiz erstellen
          </Button>
        </div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">
          Keine Ergebnisse für „{search}"
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-0">
          {sorted.map(note => (
            <NoteCard
              key={note.record_id}
              note={note}
              colorClass={getNoteColor(note.record_id)}
              onClick={() => setViewRecord(note)}
              onDelete={e => {
                e.stopPropagation();
                setDeleteTarget(note);
              }}
            />
          ))}
        </div>
      )}

      {/* Create dialog */}
      <NotizDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreate}
        enablePhotoScan={AI_PHOTO_SCAN['Notiz']}
        enablePhotoLocation={AI_PHOTO_LOCATION['Notiz']}
      />

      {/* View dialog */}
      {viewRecord && (
        <NotizViewDialog
          open={!!viewRecord}
          onClose={() => setViewRecord(null)}
          record={viewRecord}
          onEdit={(r: Notiz) => {
            setViewRecord(null);
            setEditRecord(r);
          }}
        />
      )}

      {/* Edit dialog */}
      {editRecord && (
        <NotizDialog
          open={!!editRecord}
          onClose={() => setEditRecord(null)}
          onSubmit={handleEdit}
          defaultValues={editRecord.fields}
          enablePhotoScan={AI_PHOTO_SCAN['Notiz']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Notiz']}
        />
      )}

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Notiz löschen"
        description={`Möchtest du die Notiz „${deleteTarget?.fields.titel ?? 'Unbenannt'}" wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.`}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

interface NoteCardProps {
  note: Notiz;
  colorClass: string;
  onClick: () => void;
  onDelete: (e: React.MouseEvent) => void;
}

function NoteCard({ note, colorClass, onClick, onDelete }: NoteCardProps) {
  const { titel, inhalt, datum } = note.fields;
  const displayTitle = titel || 'Unbenannt';
  const hasContent = !!inhalt?.trim();

  return (
    <div
      onClick={onClick}
      className={`break-inside-avoid mb-4 rounded-2xl border p-4 cursor-pointer group transition-all duration-150 hover:shadow-md hover:-translate-y-0.5 ${colorClass}`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <h3 className="font-semibold text-foreground text-sm leading-snug min-w-0 truncate">
          {displayTitle}
        </h3>
        <button
          onClick={onDelete}
          className="shrink-0 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
          title="Löschen"
        >
          <Trash2 size={13} />
        </button>
      </div>

      {hasContent && (
        <p className="text-sm text-foreground/70 leading-relaxed line-clamp-6 whitespace-pre-wrap break-words">
          {inhalt}
        </p>
      )}

      {datum && (
        <div className="flex items-center gap-1 mt-3 pt-2 border-t border-current/10">
          <Calendar size={11} className="text-muted-foreground shrink-0" />
          <span className="text-xs text-muted-foreground">{formatDate(datum)}</span>
        </div>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
      </div>
      <div className="columns-1 sm:columns-2 lg:columns-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <Skeleton key={i} className="break-inside-avoid mb-4 rounded-2xl" style={{ height: `${120 + (i % 3) * 60}px` }} />
        ))}
      </div>
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <AlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">{error.message}</p>
      </div>
      <Button variant="outline" size="sm" onClick={onRetry}>Erneut versuchen</Button>
    </div>
  );
}
