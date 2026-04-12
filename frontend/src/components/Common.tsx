import React from 'react';
import { AlertCircle, CheckCircle } from 'lucide-react';

export function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-8">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
    </div>
  );
}

interface AlertProps {
  type: 'error' | 'success';
  message: string;
  onClose?: () => void;
}

export function Alert({ type, message, onClose }: AlertProps) {
  const bgColor = type === 'error' ? 'bg-red-50' : 'bg-green-50';
  const borderColor = type === 'error' ? 'border-red-200' : 'border-green-200';
  const textColor = type === 'error' ? 'text-red-800' : 'text-green-800';
  const Icon = type === 'error' ? AlertCircle : CheckCircle;

  return (
    <div className={`${bgColor} border-l-4 ${borderColor} p-4 mb-4 flex items-start gap-3`}>
      <Icon className={`${textColor} flex-shrink-0 mt-0.5`} size={20} />
      <div className="flex-1">
        <p className={`${textColor} font-medium`}>{message}</p>
      </div>
      {onClose && (
        <button onClick={onClose} className={`${textColor} hover:opacity-75`}>
          ✕
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="text-center py-12">
      <p className="text-gray-400 text-lg font-medium">{title}</p>
      <p className="text-gray-500 text-sm mt-2">{description}</p>
    </div>
  );
}
