import { Camera, Pen, Save, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import type {
  MedicalHistoryRecord,
  Patient,
  PatientNote,
} from '../../types/clinic';
import { getTodayIso } from '../../utils/format';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';

interface MedicalHistoryModalProps {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  editingNote?: PatientNote | null;
  onSave: (payload: {
    date: string;
    title: string;
    content: string;
    medicalHistory: MedicalHistoryRecord;
  }) => Promise<void>;
}

const EMPTY_RECORD: MedicalHistoryRecord = {
  photos: [],
  chiefComplaint: '',
  historyOfPresentIllness: '',
  pastMedicalHistory: '',
  familyHistory: '',
  diagnosis: '',
  treatmentPlans: '',
};

function formatSummary(rec: MedicalHistoryRecord): string {
  const sections: Array<[string, string]> = [
    ['1. Chief Complaint', rec.chiefComplaint],
    ['2. History of Present Illness', rec.historyOfPresentIllness],
    ['3. Past Medical History', rec.pastMedicalHistory],
    ['4. Family History', rec.familyHistory],
    ['5. Diagnosis', rec.diagnosis],
    ['6. Treatment Plans', rec.treatmentPlans],
  ];
  return sections
    .filter(([, val]) => val.trim().length > 0)
    .map(([label, val]) => `${label}: ${val.trim()}`)
    .join('\n');
}

export function MedicalHistoryModal({
  open,
  onClose,
  patient,
  editingNote,
  onSave,
}: MedicalHistoryModalProps) {
  const { t } = useLanguage();
  const [noteDate, setNoteDate] = useState(getTodayIso());
  const [form, setForm] = useState<MedicalHistoryRecord>(EMPTY_RECORD);
  const [isEditing, setIsEditing] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingNote?.medicalHistory) {
      setNoteDate(editingNote.date);
      setForm({
        ...EMPTY_RECORD,
        ...editingNote.medicalHistory,
        photos: editingNote.medicalHistory.photos ?? [],
      });
      setIsEditing(false);
    } else {
      setNoteDate(getTodayIso());
      setForm({ ...EMPTY_RECORD, photos: [] });
      setIsEditing(true);
    }
  }, [open, editingNote]);

  const handlePhotoUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const url = String(reader.result ?? '');
        if (!url) return;
        setForm((prev) => ({
          ...prev,
          photos: [...(prev.photos ?? []), url],
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const summary = formatSummary(form);
    if (!summary && (form.photos?.length ?? 0) === 0) return;

    setSaving(true);
    try {
      await onSave({
        date: noteDate,
        title: form.chiefComplaint.trim()
          ? `Medical History — ${form.chiefComplaint.trim()}`
          : 'Medical History Note',
        content: summary || 'Patient photo(s) attached',
        medicalHistory: form,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        editingNote
          ? `Medical History — ${patient?.name ?? ''}`
          : `Create Medical History Note — ${patient?.name ?? ''}`
      }
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            {t('Close')}
          </button>
          {!isEditing ? (
            <button
              type="button"
              className="btn btn-pink"
              onClick={() => setIsEditing(true)}
            >
              <Pen size={14} />
              {t('Edit')}
            </button>
          ) : (
            <button
              type="submit"
              form="simple-med-history-form"
              className="btn btn-pink"
              disabled={saving}
            >
              <Save size={14} />
              {saving ? t('Saving…') : t('Save')}
            </button>
          )}
        </>
      }
    >
      <form
        id="simple-med-history-form"
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
      >
        {/* Top Row: Patient Photo(s) + Date */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            justifyContent: 'space-between',
            gap: 14,
            padding: 12,
            borderRadius: 12,
            border: '1px solid var(--border-color)',
            background: 'var(--bg-surface-subtle)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)' }}>
              {t('Patient Photo')}
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
              {(form.photos ?? []).map((src, idx) => (
                <div
                  key={idx}
                  style={{
                    position: 'relative',
                    width: 84,
                    height: 84,
                    borderRadius: 10,
                    overflow: 'hidden',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <img
                    src={src}
                    alt={`Patient ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                  {isEditing && (
                    <button
                      type="button"
                      className="btn btn-icon btn-sm"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          photos: (prev.photos ?? []).filter((_, i) => i !== idx),
                        }))
                      }
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        width: 22,
                        height: 22,
                        padding: 0,
                        background: 'rgba(15, 23, 42, 0.75)',
                        color: '#fff',
                        border: 'none',
                      }}
                      title="Remove photo"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              ))}

              {isEditing && (
                <label
                  style={{
                    width: 110,
                    height: 84,
                    borderRadius: 10,
                    border: '1.5px dashed var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    cursor: 'pointer',
                    fontSize: 12,
                    color: 'var(--text-muted)',
                    background: 'var(--bg-surface)',
                  }}
                >
                  <Camera size={18} />
                  <span>{t('Add Photo')}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      handlePhotoUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
          </div>

          <div className="form-group" style={{ width: 165 }}>
            <label>{t('Date')}</label>
            <DatePicker value={noteDate} onChange={setNoteDate} />
          </div>
        </div>

        {/* 6 Free-Text Clinical Sections */}
        <div className="form-group">
          <label>{t('1. Chief Complaint')}</label>
          <textarea
            className="textarea"
            rows={2}
            readOnly={!isEditing}
            placeholder={t('Write chief complaint...')}
            value={form.chiefComplaint}
            onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>{t('2. History of Present Illness')}</label>
          <textarea
            className="textarea"
            rows={3}
            readOnly={!isEditing}
            placeholder={t('Write history of present illness...')}
            value={form.historyOfPresentIllness}
            onChange={(e) => setForm({ ...form, historyOfPresentIllness: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>{t('3. Past Medical History')}</label>
          <textarea
            className="textarea"
            rows={2}
            readOnly={!isEditing}
            placeholder={t('Write past medical history...')}
            value={form.pastMedicalHistory}
            onChange={(e) => setForm({ ...form, pastMedicalHistory: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>{t('4. Family History')}</label>
          <textarea
            className="textarea"
            rows={2}
            readOnly={!isEditing}
            placeholder={t('Write family history...')}
            value={form.familyHistory}
            onChange={(e) => setForm({ ...form, familyHistory: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>{t('5. Diagnosis')}</label>
          <textarea
            className="textarea"
            rows={2}
            readOnly={!isEditing}
            placeholder={t('Write diagnosis...')}
            value={form.diagnosis}
            onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>{t('6. Treatment Plans')}</label>
          <textarea
            className="textarea"
            rows={3}
            readOnly={!isEditing}
            placeholder={t('Write treatment plans...')}
            value={form.treatmentPlans}
            onChange={(e) => setForm({ ...form, treatmentPlans: e.target.value })}
          />
        </div>
      </form>
    </Modal>
  );
}
