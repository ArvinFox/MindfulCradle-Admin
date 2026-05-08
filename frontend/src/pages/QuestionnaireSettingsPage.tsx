import { useState, useEffect } from 'react';
import { LoadingSpinner, Alert } from '../components/Common';
import api from '../services/api';
import { Save, AlertCircle } from 'lucide-react';

export function QuestionnaireSettingsPage() {
  const [settings, setSettings] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [unsavedChanges, setUnsavedChanges] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);
        console.log('Fetching questionnaire settings...');
        const data = await api.getAllQuestionnaireSettings();
        console.log('Settings fetched:', data);
        setSettings(data);
      } catch (err: any) {
        console.error('Failed to fetch settings:', err);
        setError(`Failed to load settings: ${err.message}`);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const parseDateInput = (dateInput: unknown): Date | null => {
    if (!dateInput) return null;

    if (dateInput instanceof Date) {
      return isNaN(dateInput.getTime()) ? null : dateInput;
    }

    if (
      typeof dateInput === 'object' &&
      dateInput !== null &&
      typeof (dateInput as { toDate?: () => Date }).toDate === 'function'
    ) {
      const parsed = (dateInput as { toDate: () => Date }).toDate();
      return isNaN(parsed.getTime()) ? null : parsed;
    }

    if (typeof dateInput === 'string' || typeof dateInput === 'number') {
      const parsed = new Date(dateInput);
      return isNaN(parsed.getTime()) ? null : parsed;
    }

    if (typeof dateInput === 'object' && dateInput !== null) {
      const timestampLike = dateInput as {
        seconds?: number;
        _seconds?: number;
        nanoseconds?: number;
        _nanoseconds?: number;
      };
      const seconds = timestampLike.seconds ?? timestampLike._seconds;
      const nanoseconds = timestampLike.nanoseconds ?? timestampLike._nanoseconds ?? 0;

      if (typeof seconds === 'number' && typeof nanoseconds === 'number') {
        const millis = seconds * 1000 + Math.floor(nanoseconds / 1000000);
        const parsed = new Date(millis);
        return isNaN(parsed.getTime()) ? null : parsed;
      }
    }

    return null;
  };

  const handleDateChange = (type: string, attempt: string, value: string) => {
    setSettings(prev => ({
      ...prev,
      [type]: {
        ...prev[type],
        [attempt]: value || null,
      },
    }));
    setUnsavedChanges(true);
  };

  const validateDateOrder = (): string | null => {
    const types: ('dass21' | 'maas' | 'pws18')[] = ['dass21', 'maas', 'pws18'];
    const labels: Record<string, string> = { dass21: 'DASS-21', maas: 'MAAS', pws18: 'PWS-18' };

    for (const type of types) {
      const s = settings[type];
      if (!s) continue;

      const d1 = parseDateInput(s.attempt_1_date);
      const d2 = parseDateInput(s.attempt_2_date);
      const d3 = parseDateInput(s.attempt_3_date);

      if (d1 && d2 && d1 >= d2) {
        return `${labels[type]}: Attempt 1 date must be earlier than Attempt 2 date.`;
      }
      if (d2 && d3 && d2 >= d3) {
        return `${labels[type]}: Attempt 2 date must be earlier than Attempt 3 date.`;
      }
      if (d1 && d3 && !d2 && d1 >= d3) {
        return `${labels[type]}: Attempt 1 date must be earlier than Attempt 3 date.`;
      }
    }

    return null;
  };

  const handleSave = async () => {
    try {
      setError('');

      const validationError = validateDateOrder();
      if (validationError) {
        setError(validationError);
        return;
      }

      const types: ('dass21' | 'maas' | 'pws18')[] = ['dass21', 'maas', 'pws18'];

      for (const type of types) {
        if (settings[type]) {
          const dataToSave: Record<string, any> = {};

          // Process all three attempt dates
          for (let i = 1; i <= 3; i++) {
            const dateKey = `attempt_${i}_date`;
            const dateValue = settings[type][dateKey];
            const parsedDate = parseDateInput(dateValue);
            dataToSave[dateKey] = parsedDate ? parsedDate.toISOString() : null;
          }

          console.log(`Saving ${type} settings:`, dataToSave);
          await api.updateQuestionnaireSettings(type, dataToSave);
        }
      }

      setSuccess('Questionnaire settings saved successfully');
      setUnsavedChanges(false);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(`Failed to save settings: ${err.message}`);
    }
  };

  const getDatetimeValue = (dateInput: any) => {
    if (!dateInput) return '';

    try {
      const date = parseDateInput(dateInput);
      if (!date) {
        console.warn('Invalid date after conversion:', dateInput);
        return '';
      }

      const result = date.toISOString().slice(0, 16);
      console.log('DateTime value:', result);
      return result;
    } catch (e) {
      console.error('Error parsing date:', dateInput, e);
      return '';
    }
  };

  if (loading) return <LoadingSpinner />;

  // Ensure settings object has the required structure even if API returns empty/null
  const defaultSettings = {
    dass21: settings.dass21 || { attempt_1_date: null, attempt_2_date: null, attempt_3_date: null },
    maas: settings.maas || { attempt_1_date: null, attempt_2_date: null, attempt_3_date: null },
    pws18: settings.pws18 || { attempt_1_date: null, attempt_2_date: null, attempt_3_date: null },
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Questionnaire Settings</h1>
        <p className="text-gray-600 mt-2">Manage questionnaire unlock dates and times</p>
      </div>

      {error && <Alert type="error" message={error} onClose={() => setError('')} />}
      {success && <Alert type="success" message={success} onClose={() => setSuccess('')} />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* DASS-21 Settings */}
        <div className="bg-white rounded-lg shadow p-6 border-l-4 border-rose-500">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-rose-500 rounded-full"></span>
            DASS-21 Assessment
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Depression, Anxiety & Stress Scale - Configure when each attempt becomes available to users.
          </p>

          <div className="space-y-3">
            {[1, 2, 3].map(attempt => (
              <div key={`dass21-attempt-${attempt}`}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Attempt {attempt} Unlock Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={getDatetimeValue(defaultSettings.dass21?.[`attempt_${attempt}_date`] || '')}
                  onChange={e =>
                    handleDateChange('dass21', `attempt_${attempt}_date`, e.target.value)
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-rose-500"
                />
              </div>
            ))}
          </div>
        </div>

        {/* MAAS Settings */}
        <div className="bg-white rounded-lg shadow p-6 border-l-4 border-amber-500">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-amber-500 rounded-full"></span>
            MAAS Assessment
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Mindful Attention Awareness Scale - Configure when each attempt becomes available to users.
          </p>

          <div className="space-y-3">
            {[1, 2, 3].map(attempt => (
              <div key={`maas-attempt-${attempt}`}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Attempt {attempt} Unlock Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={getDatetimeValue(defaultSettings.maas?.[`attempt_${attempt}_date`] || '')}
                  onChange={e =>
                    handleDateChange('maas', `attempt_${attempt}_date`, e.target.value)
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-amber-500"
                />
              </div>
            ))}
          </div>
        </div>

        {/* PWS-18 Settings */}
        <div className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500">
          <h2 className="text-xl font-bold text-gray-900 mb-4 flex items-center gap-2">
            <span className="w-3 h-3 bg-green-500 rounded-full"></span>
            PWS-18 Assessment
          </h2>
          <p className="text-sm text-gray-600 mb-4">
            Perceived Worry Severity Scale - Configure when each attempt becomes available to users.
          </p>

          <div className="space-y-3">
            {[1, 2, 3].map(attempt => (
              <div key={`pws18-attempt-${attempt}`}>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Attempt {attempt} Unlock Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={getDatetimeValue(defaultSettings.pws18?.[`attempt_${attempt}_date`] || '')}
                  onChange={e =>
                    handleDateChange('pws18', `attempt_${attempt}_date`, e.target.value)
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-green-500"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-lg">
        <div className="flex gap-3">
          <AlertCircle className="text-blue-600 flex-shrink-0" size={20} />
          <div>
            <h3 className="font-semibold text-blue-900">How It Works</h3>
            <ul className="text-sm text-blue-800 mt-1 space-y-1">
              <li>• Set the date and time when each assessment attempt becomes available to users</li>
              <li>• Users can only take an assessment if the current time is after the unlock date</li>
              <li>• Leave blank if the attempt should always be available</li>
              <li>• Changes are saved to Firebase and will take effect immediately</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex gap-3">
        <button
          onClick={handleSave}
          disabled={!unsavedChanges}
          className={`flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-colors ${unsavedChanges
              ? 'bg-purple-600 hover:bg-purple-700 text-white'
              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
            }`}
        >
          <Save size={20} />
          {unsavedChanges ? 'Save Changes' : 'No Changes'}
        </button>
      </div>
    </div>
  );
}
