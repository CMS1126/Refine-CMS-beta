import { Check, ImagePlus, Pen, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { services } from '../../services';
import type { Patient, PatientNote } from '../../types/clinic';
import { formatDateDdMmYyyy, getTodayIso } from '../../utils/format';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';

interface PatientNotebookModalProps {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  initialEditingNote?: PatientNote | null;
  openWithForm?: boolean;
  onChanged?: () => void | Promise<void>;
}

export function PatientNotebookModal({
  open,
  onClose,
  patient,
  initialEditingNote = null,
  openWithForm = true,
  onChanged,
}: PatientNotebookModalProps) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [notesList, setNotesList] = useState<PatientNote[]>([]);
  const [showAddForm, setShowAddForm] = useState(openWithForm);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDate, setNoteDate] = useState(getTodayIso());
  const [noteTitle, setNoteTitle] = useState('');
  const [noteText, setNoteText] = useState('');
  const [attachName, setAttachName] = useState('');

  useEffect(() => {
    if (!open || !patient) return;
    services.patients.listNotes(patient.id).then((all) => {
      setNotesList(all.filter((n) => !n.medicalHistory));
    });
    if (initialEditingNote) {
      setEditingNoteId(initialEditingNote.id);
      setNoteDate(initialEditingNote.date);
      setNoteTitle(initialEditingNote.title ?? '');
      setNoteText(initialEditingNote.content);
      setAttachName('');
      setShowAddForm(true);
    } else {
      setEditingNoteId(null);
      setNoteDate(getTodayIso());
      setNoteTitle('');
      setNoteText('');
      setAttachName('');
      setShowAddForm(openWithForm);
    }
  }, [open, patient, initialEditingNote, openWithForm]);

  const reloadNotes = async () => {
    if (!patient) return;
    const all = await services.patients.listNotes(patient.id);
    setNotesList(all.filter((n) => !n.medicalHistory));
    await onChanged?.();
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!patient || !noteText.trim()) return;
    if (editingNoteId) {
      await services.patients.updateNote(editingNoteId, {
        title: noteTitle.trim() || undefined,
        content: noteText.trim(),
        date: noteDate,
      });
    } else {
      await services.patients.addNote(
        patient.id,
        noteText.trim(),
        user?.name ?? 'Front Desk',
        noteTitle.trim() || undefined,
        noteDate
      );
    }
    setEditingNoteId(null);
    setNoteTitle('');
    setNoteText('');
    setAttachName('');
    setShowAddForm(false);
    await reloadNotes();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={patient ? `Patient Notebook — ${patient.name}` : 'Patient Notebook'}
      subtitle="Clinical follow-ups, reminders, and observations"
      size="md"
      footer={
        <button type="button" className="btn" onClick={onClose}>
          {t('Close')}
        </button>
      }
    >
      <button
        type="button"
        className="btn btn-lapeau-gradient"
        style={{ width: '100%', height: 42 }}
        onClick={() => {
          setEditingNoteId(null);
          setNoteTitle('');
          setNoteText('');
          setNoteDate(getTodayIso());
          setAttachName('');
          setShowAddForm((v) => !v);
        }}
      >
        <Plus size={15} />
        {t('Add New Entry')}
      </button>

      {showAddForm && (
        <form
          onSubmit={handleSave}
          className="card"
          style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ fontWeight: 700, fontSize: 13 }}>
            {editingNoteId ? t('Edit Notebook Entry') : t('New Notebook Entry')}
          </div>
          <div className="form-grid-2">
            <div className="form-group">
              <label>{t('Date *')}</label>
              <DatePicker value={noteDate} onChange={setNoteDate} />
            </div>
            <div className="form-group">
              <label>{t('Title')}</label>
              <input
                className="input"
                placeholder={t('e.g., Follow-up required, Skin analysis')}
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
              />
            </div>
          </div>
          <div className="form-group">
            <label>{t('Notes *')}</label>
            <textarea
              className="textarea"
              rows={3}
              required
              placeholder={t('Additional details, observations, or instructions...')}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>{t('Attachment (Optional)')}</label>
            <label
              style={{
                border: '1.5px dashed var(--border-color)',
                borderRadius: 10,
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
                fontSize: 12.5,
                color: 'var(--text-muted)',
              }}
            >
              <ImagePlus size={15} />
              {attachName || t('Click to upload image or file')}
              <input
                type="file"
                accept="image/*,.pdf"
                style={{ display: 'none' }}
                onChange={(e) => setAttachName(e.target.files?.[0]?.name ?? '')}
              />
            </label>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setShowAddForm(false);
                setEditingNoteId(null);
              }}
            >
              {t('Cancel')}
            </button>
            <button type="submit" className="btn btn-sm btn-pink">
              {t('Save')}
            </button>
          </div>
        </form>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 13 }}>{t('Notebook Entries')}</strong>
        <span className="badge badge-purple">{t(`${notesList.length} Entries`)}</span>
      </div>

      {notesList.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
          {t('No notebook entries yet.')}
        </div>
      ) : (
        notesList.map((n) => (
          <div
            key={n.id}
            style={{
              padding: 12,
              borderRadius: 12,
              border: '1px solid var(--border-color)',
              background: n.done ? '#f9fafb' : 'var(--bg-surface)',
              opacity: n.done ? 0.7 : 1,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="mono" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                {formatDateDdMmYyyy(n.date)} · {n.authorName}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  title={n.done ? 'Reopen' : 'Mark Done'}
                  onClick={async () => {
                    await services.patients.toggleNoteDone(n.id);
                    await reloadNotes();
                  }}
                >
                  <Check size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  title="Edit"
                  onClick={() => {
                    setEditingNoteId(n.id);
                    setNoteDate(n.date);
                    setNoteTitle(n.title ?? '');
                    setNoteText(n.content);
                    setShowAddForm(true);
                  }}
                >
                  <Pen size={12} />
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger-outline"
                  title="Delete"
                  onClick={async () => {
                    await services.patients.deleteNote(n.id);
                    await reloadNotes();
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
            {n.title && <strong style={{ fontSize: 13 }}>{n.title}</strong>}
            <div
              style={{
                fontSize: 13,
                textDecoration: n.done ? 'line-through' : 'none',
              }}
            >
              {n.content}
            </div>
          </div>
        ))
      )}
    </Modal>
  );
}
