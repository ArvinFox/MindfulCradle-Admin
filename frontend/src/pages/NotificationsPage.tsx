import { useState, useEffect, useCallback } from 'react';
import {
  Bell, Plus, Send, Trash2, ChevronDown, Clock,
  CheckCircle, XCircle, Calendar, RefreshCw, Edit2, X,
} from 'lucide-react';
import { collection, onSnapshot, query, orderBy, deleteDoc, doc } from 'firebase/firestore';
import { db } from '../services/firebaseConfig';
import { LoadingSpinner, Alert, EmptyState } from '../components/Common';
import {
  NotificationTemplate, NotificationTarget,
  NotificationCampaign, CampaignStatus, RecurrenceType,
} from '../types';
import api from '../services/api';

// ─── Constants ───────────────────────────────────────────────────────────────

const TARGET_OPTIONS: { value: NotificationTarget; label: string; description: string }[] = [
  { value: 'all_users', label: 'All Users',     description: 'Everyone who has the app' },
  { value: 'lang_en',   label: 'English Users', description: 'Users with English selected' },
  { value: 'lang_si',   label: 'Sinhala Users', description: 'Users with Sinhala selected' },
  { value: 'user',      label: 'Specific User', description: 'Send to one user by ID' },
];

const TARGET_BADGE: Record<NotificationTarget, string> = {
  all_users: 'bg-blue-100 text-blue-800',
  lang_en:   'bg-green-100 text-green-800',
  lang_si:   'bg-yellow-100 text-yellow-800',
  user:      'bg-purple-100 text-purple-800',
};

const TARGET_LABEL: Record<NotificationTarget, string> = {
  all_users: 'All Users',
  lang_en:   'English Users',
  lang_si:   'Sinhala Users',
  user:      'Specific User',
};

const STATUS_CONFIG: Record<CampaignStatus, { label: string; className: string; Icon: any }> = {
  sending:   { label: 'Sending…',  className: 'bg-gray-100 text-gray-600',   Icon: Clock },
  sent:      { label: 'Sent',      className: 'bg-green-100 text-green-800', Icon: CheckCircle },
  scheduled: { label: 'Scheduled', className: 'bg-blue-100 text-blue-800',   Icon: Clock },
  failed:    { label: 'Failed',    className: 'bg-red-100 text-red-800',     Icon: XCircle },
};

const RECURRENCE_OPTIONS: { value: RecurrenceType; label: string }[] = [
  { value: 'once',   label: 'One-time only' },
  { value: 'daily',  label: 'Every day (same time)' },
  { value: 'weekly', label: 'Every week (same day & time)' },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso?: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function defaultScheduleTime() {
  const d = new Date(Date.now() + 15 * 60 * 1000);
  return d.toISOString().slice(0, 16);
}

/** Convert a Firestore Timestamp-like object (from onSnapshot) to ISO string */
function toIso(v: any): string | null {
  if (!v) return null;
  if (typeof v === 'string') return v;
  if (v.toDate) return v.toDate().toISOString();
  if (v.seconds) return new Date(v.seconds * 1000).toISOString();
  return null;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type SendMode = 'now' | 'schedule';
type Tab = 'compose' | 'templates' | 'campaigns';

interface FormState {
  title: string;
  body: string;
  target: NotificationTarget;
  userId: string;
  sendMode: SendMode;
  scheduledAt: string;
  recurrence: RecurrenceType;
}

const EMPTY_FORM: FormState = {
  title: '',
  body: '',
  target: 'all_users',
  userId: '',
  sendMode: 'now',
  scheduledAt: defaultScheduleTime(),
  recurrence: 'once',
};

// ─── Component ────────────────────────────────────────────────────────────────

export function NotificationsPage() {
  const [activeTab, setActiveTab]   = useState<Tab>('compose');
  const [templates, setTemplates]   = useState<NotificationTemplate[]>([]);
  const [campaigns, setCampaigns]   = useState<NotificationCampaign[]>([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState('');
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');
  const [form, setForm]             = useState<FormState>(EMPTY_FORM);
  const [actionId, setActionId]     = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<NotificationCampaign | null>(null);
  const [campaignEditForm, setCampaignEditForm] = useState<{
    title: string; body: string; target: NotificationTarget;
    userId: string; scheduledAt: string; recurrence: RecurrenceType;
  }>({ title: '', body: '', target: 'all_users', userId: '', scheduledAt: defaultScheduleTime(), recurrence: 'once' });
  const [campaignEditSaving, setCampaignEditSaving] = useState(false);

  const clearMessages = () => { setError(''); setSuccess(''); };
  const showSuccess = (msg: string) => {
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 4000);
  };

  // ── Load templates from backend ─────────────────────────────────────────────
  const loadTemplates = useCallback(async () => {
    try {
      const data = await api.getNotificationTemplates();
      setTemplates(data);
    } catch (err: any) {
      setError(`Failed to load templates: ${err.message}`);
    } finally {
      setTemplatesLoading(false);
    }
  }, []);

  useEffect(() => { loadTemplates(); }, [loadTemplates]);

  // ── Campaigns: real-time Firestore listener (no backend needed) ─────────────
  useEffect(() => {
    const q = query(
      collection(db, 'notification_campaigns'),
      orderBy('createdAt', 'desc'),
    );

    const unsub = onSnapshot(
      q,
      snapshot => {
        const docs = snapshot.docs.map(d => {
          const data = d.data();
          return {
            id: d.id,
            title:        data.title        ?? '',
            body:         data.body         ?? '',
            target:       data.target       ?? 'all_users',
            userId:       data.userId       ?? null,
            status:       data.status       ?? 'sent',
            recurrence:   data.recurrence   ?? 'once',
            messageId:    data.messageId    ?? null,
            scheduledAt:  toIso(data.scheduledAt),
            sentAt:       toIso(data.sentAt),
            createdAt:    toIso(data.createdAt),
            errorMessage: data.errorMessage ?? null,
          } as NotificationCampaign;
        });
        setCampaigns(docs);
        setCampaignsLoading(false);
        setFirestoreError('');
      },
      err => {
        console.error('[Firestore] notification_campaigns error:', err);
        setFirestoreError(err.message);
        setCampaignsLoading(false);
      },
    );

    return () => unsub();
  }, []);

  // ── Form helpers ────────────────────────────────────────────────────────────

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(f => ({ ...f, [key]: value }));

  const validateForm = (): boolean => {
    if (!form.title.trim()) { setError('Title is required'); return false; }
    if (!form.body.trim())  { setError('Message body is required'); return false; }
    if (form.target === 'user' && !form.userId.trim()) {
      setError('User ID is required for Specific User target');
      return false;
    }
    if (form.sendMode === 'schedule') {
      const d = new Date(form.scheduledAt);
      if (isNaN(d.getTime()) || d <= new Date()) {
        setError('Scheduled time must be in the future');
        return false;
      }
    }
    return true;
  };

  // ── Submit ──────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    clearMessages();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      const payload = {
        title:  form.title,
        body:   form.body,
        target: form.target,
        userId: form.target === 'user' ? form.userId : undefined,
      };

      if (form.sendMode === 'now') {
        await api.sendNotification(payload);
        showSuccess('Notification sent!');
      } else {
        await api.scheduleNotification({
          ...payload,
          scheduledAt: new Date(form.scheduledAt).toISOString(),
          recurrence:  form.recurrence,
        });
        const label = RECURRENCE_OPTIONS.find(r => r.value === form.recurrence)?.label ?? '';
        showSuccess(`Scheduled for ${formatDate(new Date(form.scheduledAt).toISOString())} · ${label}`);
      }

      setForm({ ...EMPTY_FORM, scheduledAt: defaultScheduleTime() });
      setActiveTab('campaigns');
    } catch (err: any) {
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Save template ───────────────────────────────────────────────────────────

  const handleSaveTemplate = async () => {
    clearMessages();
    if (!form.title.trim() || !form.body.trim()) {
      setError('Title and message body are required');
      return;
    }
    setSubmitting(true);
    try {
      const saved = await api.saveNotificationTemplate({
        title: form.title, body: form.body, target: form.target,
      });
      setTemplates(prev => [saved, ...prev]);
      showSuccess('Template saved!');
      setActiveTab('templates');
    } catch (err: any) {
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Send template now ───────────────────────────────────────────────────────

  const handleSendTemplate = async (template: NotificationTemplate) => {
    clearMessages();
    setActionId(template.id);
    try {
      await api.sendNotification({ title: template.title, body: template.body, target: template.target });
      showSuccess(`"${template.title}" sent!`);
    } catch (err: any) {
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!confirm('Delete this template?')) return;
    clearMessages();
    try {
      await api.deleteNotificationTemplate(id);
      setTemplates(prev => prev.filter(t => t.id !== id));
    } catch (err: any) {
      setError(err.response?.data?.error ?? err.message);
    }
  };

  const handleEditCampaign = (campaign: NotificationCampaign) => {
    setEditingCampaign(campaign);
    setCampaignEditForm({
      title: campaign.title,
      body: campaign.body,
      target: campaign.target as NotificationTarget,
      userId: campaign.userId ?? '',
      scheduledAt: campaign.scheduledAt
        ? new Date(campaign.scheduledAt).toISOString().slice(0, 16)
        : defaultScheduleTime(),
      recurrence: (campaign.recurrence as RecurrenceType) ?? 'once',
    });
    clearMessages();
  };

  const handleSaveCampaignEdit = async () => {
    if (!editingCampaign) return;
    if (!campaignEditForm.title.trim() || !campaignEditForm.body.trim()) {
      setError('Title and message body are required');
      return;
    }
    const d = new Date(campaignEditForm.scheduledAt);
    if (isNaN(d.getTime()) || d <= new Date()) {
      setError('Scheduled time must be in the future');
      return;
    }
    setCampaignEditSaving(true);
    clearMessages();
    try {
      await api.updateNotificationCampaign(editingCampaign.id, {
        title: campaignEditForm.title,
        body: campaignEditForm.body,
        target: campaignEditForm.target,
        userId: campaignEditForm.target === 'user' ? campaignEditForm.userId : undefined,
        scheduledAt: d.toISOString(),
        recurrence: campaignEditForm.recurrence,
      });
      setEditingCampaign(null);
      showSuccess('Campaign updated!');
      // onSnapshot will auto-refresh the list
    } catch (err: any) {
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setCampaignEditSaving(false);
    }
  };

  // ── Delete campaign directly from Firestore ─────────────────────────────────
  // onSnapshot will automatically remove it from the list.

  const handleDeleteCampaign = async (id: string) => {
    if (!confirm('Remove this campaign from history?')) return;
    clearMessages();
    setActionId(id);
    try {
      await deleteDoc(doc(db, 'notification_campaigns', id));
    } catch (err: any) {
      setError(`Failed to delete: ${err.message}`);
    } finally {
      setActionId(null);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  const scheduled = campaigns.filter(c => c.status === 'scheduled');
  const sent      = campaigns.filter(c => c.status === 'sent' || c.status === 'sending');
  const failed    = campaigns.filter(c => c.status === 'failed');

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'compose',   label: 'Compose' },
    { id: 'templates', label: 'Templates', count: templates.length },
    { id: 'campaigns', label: 'Campaigns',  count: campaigns.length },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Push Notifications</h1>
        <p className="text-gray-600 mt-2">Send now, schedule once, or set up daily/weekly repeats</p>
      </div>

      {error   && <Alert type="error"   message={error}   />}
      {success && <Alert type="success" message={success} />}

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex gap-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => { clearMessages(); setActiveTab(tab.id); }}
              className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-purple-600 text-purple-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className="ml-2 bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded-full">
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* ── COMPOSE TAB ─────────────────────────────────────────────────────── */}
      {activeTab === 'compose' && (
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-5">

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <input
              type="text"
              value={form.title}
              onChange={e => setField('title', e.target.value)}
              placeholder="e.g. Your weekly check-in is ready 💙"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* Body */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message *</label>
            <textarea
              value={form.body}
              onChange={e => setField('body', e.target.value)}
              placeholder="e.g. Take 2 minutes to track how you're feeling this week."
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
            />
          </div>

          {/* Target */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Send To *</label>
            <div className="relative">
              <select
                value={form.target}
                onChange={e => setField('target', e.target.value as NotificationTarget)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none bg-white"
              >
                {TARGET_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} — {opt.description}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* User ID */}
          {form.target === 'user' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">User ID *</label>
              <input
                type="text"
                value={form.userId}
                onChange={e => setField('userId', e.target.value)}
                placeholder="Paste the user's Firestore document ID"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 font-mono text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">Find this in the Users tab.</p>
            </div>
          )}

          {/* Send mode toggle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">When to Send</label>
            <div className="flex rounded-lg border border-gray-300 overflow-hidden w-fit">
              <button
                onClick={() => setField('sendMode', 'now')}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                  form.sendMode === 'now'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Send size={14} /> Send Now
              </button>
              <button
                onClick={() => setField('sendMode', 'schedule')}
                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium transition-colors ${
                  form.sendMode === 'schedule'
                    ? 'bg-purple-600 text-white'
                    : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                <Calendar size={14} /> Schedule
              </button>
            </div>
          </div>

          {/* Schedule options */}
          {form.sendMode === 'schedule' && (
            <div className="space-y-4 p-4 bg-gray-50 rounded-lg">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  First Send Date &amp; Time *
                </label>
                <input
                  type="datetime-local"
                  value={form.scheduledAt}
                  min={defaultScheduleTime()}
                  onChange={e => setField('scheduledAt', e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Repeat</label>
                <div className="relative w-64">
                  <select
                    value={form.recurrence}
                    onChange={e => setField('recurrence', e.target.value as RecurrenceType)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none bg-white"
                  >
                    {RECURRENCE_OPTIONS.map(r => (
                      <option key={r.value} value={r.value}>{r.label}</option>
                    ))}
                  </select>
                  <ChevronDown size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
                {form.recurrence !== 'once' && (
                  <p className="text-xs text-amber-600 mt-2 flex items-center gap-1">
                    <RefreshCw size={11} />
                    Repeats automatically each time the backend runs. Keep the backend running to maintain recurring sends.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex items-center gap-2 px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg font-medium"
            >
              {form.sendMode === 'now' ? <Send size={16} /> : <Clock size={16} />}
              {submitting
                ? (form.sendMode === 'now' ? 'Sending…' : 'Scheduling…')
                : (form.sendMode === 'now' ? 'Send Now' : 'Schedule')}
            </button>
            <button
              onClick={handleSaveTemplate}
              disabled={submitting}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 rounded-lg font-medium"
            >
              <Bell size={16} />
              Save as Template
            </button>
          </div>
        </div>
      )}

      {/* ── TEMPLATES TAB ───────────────────────────────────────────────────── */}
      {activeTab === 'templates' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-500">Saved drafts you can fire any time.</p>
            <button
              onClick={() => setActiveTab('compose')}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm font-medium"
            >
              <Plus size={16} /> New
            </button>
          </div>

          {templatesLoading ? (
            <LoadingSpinner />
          ) : templates.length === 0 ? (
            <EmptyState title="No templates yet" description="Go to Compose and click 'Save as Template'." />
          ) : (
            templates.map(template => (
              <div key={template.id} className="bg-white rounded-xl border border-gray-200 p-5 flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-gray-900 truncate">{template.title}</span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${TARGET_BADGE[template.target]}`}>
                      {TARGET_LABEL[template.target]}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 line-clamp-2">{template.body}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleSendTemplate(template)}
                    disabled={actionId === template.id}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
                  >
                    <Send size={14} />
                    {actionId === template.id ? 'Sending…' : 'Send Now'}
                  </button>
                  <button
                    onClick={() => handleDeleteTemplate(template.id)}
                    className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg"
                    title="Delete template"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── CAMPAIGNS TAB ───────────────────────────────────────────────────── */}
      {activeTab === 'campaigns' && (
        <div className="space-y-6">
          <p className="text-sm text-gray-500">
            Synced live from Firebase — visible even if the backend is offline.
          </p>

          {/* Firestore permission error — shown with fix instructions */}
          {firestoreError && (
            <div className="bg-red-50 border border-red-300 rounded-xl p-5 space-y-3">
              <p className="font-semibold text-red-700 flex items-center gap-2">
                <XCircle size={18} /> Firestore permission denied
              </p>
              <p className="text-sm text-red-600 font-mono break-all">{firestoreError}</p>
              <div className="text-sm text-gray-700 space-y-2">
                <p className="font-medium">Fix in 30 seconds:</p>
                <ol className="list-decimal list-inside space-y-1 text-gray-600">
                  <li>Open <a href="https://console.firebase.google.com/project/mamamind-3161c/firestore/rules" target="_blank" rel="noreferrer" className="underline text-blue-600">Firebase Console → Firestore → Rules</a></li>
                  <li>Add these rules inside the <code className="bg-gray-100 px-1 rounded">match /databases/&#123;database&#125;/documents</code> block:</li>
                </ol>
                <pre className="bg-gray-900 text-green-400 text-xs p-3 rounded-lg overflow-x-auto mt-2">{`match /notification_campaigns/{docId} {
  allow read, write: if request.auth != null
    && request.auth.uid == 'LOjsuTaqvDasfnzXXXFMDFv3DCN2';
}
match /notification_templates/{docId} {
  allow read, write: if request.auth != null
    && request.auth.uid == 'LOjsuTaqvDasfnzXXXFMDFv3DCN2';
}`}</pre>
                <p className="text-xs text-gray-500">3. Click Publish — campaigns will appear here instantly.</p>
              </div>
            </div>
          )}

          {campaignsLoading && !firestoreError ? (
            <LoadingSpinner />
          ) : !firestoreError && campaigns.length === 0 ? (
            <EmptyState title="No campaigns yet" description="Notifications you send or schedule will appear here automatically." />
          ) : (
            <>
              {/* Scheduled (including recurring) */}
              {scheduled.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                    Scheduled / Recurring ({scheduled.length})
                  </h3>
                  <div className="space-y-3">
                    {scheduled.map(c =>
                      editingCampaign?.id === c.id ? (
                        <CampaignEditForm
                          key={c.id}
                          form={campaignEditForm}
                          setForm={setCampaignEditForm}
                          onSave={handleSaveCampaignEdit}
                          onCancel={() => setEditingCampaign(null)}
                          saving={campaignEditSaving}
                        />
                      ) : (
                        <CampaignRow key={c.id} campaign={c} onDelete={handleDeleteCampaign} onEdit={handleEditCampaign} actionId={actionId} />
                      )
                    )}
                  </div>
                </section>
              )}

              {/* Sent */}
              {sent.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                    Sent ({sent.length})
                  </h3>
                  <div className="space-y-3">
                    {sent.map(c => <CampaignRow key={c.id} campaign={c} onDelete={handleDeleteCampaign} actionId={actionId} />)}
                  </div>
                </section>
              )}

              {/* Failed */}
              {failed.length > 0 && (
                <section>
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
                    Failed ({failed.length})
                  </h3>
                  <div className="space-y-3">
                    {failed.map(c => <CampaignRow key={c.id} campaign={c} onDelete={handleDeleteCampaign} actionId={actionId} />)}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ─── CampaignRow sub-component ────────────────────────────────────────────────

function CampaignRow({
  campaign,
  onDelete,
  onEdit,
  actionId,
}: {
  campaign: NotificationCampaign;
  onDelete: (id: string) => void;
  onEdit?: (campaign: NotificationCampaign) => void;
  actionId: string | null;
}) {
  const cfg = STATUS_CONFIG[campaign.status] ?? STATUS_CONFIG.failed;
  const StatusIcon = cfg.Icon;

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5 flex items-start gap-4">
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-gray-900 truncate">{campaign.title}</span>
          <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full ${cfg.className}`}>
            <StatusIcon size={11} />
            {cfg.label}
          </span>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${TARGET_BADGE[campaign.target as NotificationTarget] ?? ''}`}>
            {TARGET_LABEL[campaign.target as NotificationTarget] ?? campaign.target}
          </span>
          {campaign.recurrence && campaign.recurrence !== 'once' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-violet-100 text-violet-800">
              <RefreshCw size={10} />
              {campaign.recurrence === 'daily' ? 'Daily' : 'Weekly'}
            </span>
          )}
        </div>

        <p className="text-sm text-gray-600 line-clamp-2">{campaign.body}</p>

        <div className="flex flex-wrap gap-4 text-xs text-gray-400 pt-0.5">
          {campaign.status === 'scheduled' && campaign.scheduledAt && (
            <span className="flex items-center gap-1">
              <Clock size={11} /> Next send: {formatDate(campaign.scheduledAt)}
            </span>
          )}
          {campaign.status === 'sent' && campaign.sentAt && (
            <span className="flex items-center gap-1">
              <CheckCircle size={11} /> Sent: {formatDate(campaign.sentAt)}
            </span>
          )}
          {campaign.status === 'failed' && campaign.errorMessage && (
            <span className="flex items-center gap-1 text-red-400">
              <XCircle size={11} /> {campaign.errorMessage}
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {campaign.status === 'scheduled' && onEdit && (
          <button
            onClick={() => onEdit(campaign)}
            className="p-1.5 text-gray-400 hover:text-purple-600 rounded-lg"
            title="Edit campaign"
          >
            <Edit2 size={16} />
          </button>
        )}
        <button
          onClick={() => onDelete(campaign.id)}
          disabled={actionId === campaign.id}
          className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg disabled:opacity-50"
          title="Delete campaign"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}


// --- CampaignEditForm sub-component ------------------------------------------

function CampaignEditForm({
  form,
  setForm,
  onSave,
  onCancel,
  saving,
}: {
  form: { title: string; body: string; target: NotificationTarget; userId: string; scheduledAt: string; recurrence: RecurrenceType };
  setForm: React.Dispatch<React.SetStateAction<{ title: string; body: string; target: NotificationTarget; userId: string; scheduledAt: string; recurrence: RecurrenceType }>>;
  onSave: () => void;
  onCancel: () => void;
  saving: boolean;
}) {
  return (
    <div className="bg-white rounded-xl border border-purple-300 p-5 space-y-3 shadow-sm">
      <p className="text-sm font-semibold text-purple-700">Edit Campaign</p>
      <input
        type="text"
        value={form.title}
        onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
        placeholder="Title"
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
      />
      <textarea
        value={form.body}
        onChange={e => setForm(f => ({ ...f, body: e.target.value }))}
        placeholder="Message body"
        rows={3}
        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
      />
      <div className="flex flex-wrap gap-3">
        <div className="relative w-48">
          <select
            value={form.target}
            onChange={e => setForm(f => ({ ...f, target: e.target.value as NotificationTarget }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none bg-white"
          >
            {TARGET_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
          </select>
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
        {form.target === 'user' && (
          <input
            type="text"
            value={form.userId}
            onChange={e => setForm(f => ({ ...f, userId: e.target.value }))}
            placeholder="User ID"
            className="flex-1 min-w-40 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        )}
        <input
          type="datetime-local"
          value={form.scheduledAt}
          onChange={e => setForm(f => ({ ...f, scheduledAt: e.target.value }))}
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
        />
        <div className="relative w-36">
          <select
            value={form.recurrence}
            onChange={e => setForm(f => ({ ...f, recurrence: e.target.value as RecurrenceType }))}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none bg-white"
          >
            <option value="once">Once</option>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </select>
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
        </div>
      </div>
      <div className="flex gap-2 pt-1">
        <button
          onClick={onSave}
          disabled={saving}
          className="flex items-center gap-1.5 px-4 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
        <button
          onClick={onCancel}
          disabled={saving}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 disabled:opacity-50 text-gray-700 rounded-lg text-sm font-medium"
        >
          <X size={14} /> Cancel
        </button>
      </div>
    </div>
  );
}
