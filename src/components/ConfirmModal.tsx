/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertTriangle, Trash2, HelpCircle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info';
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = '确定',
  cancelText = '取消',
  variant = 'warning'
}: ConfirmModalProps) {
  if (!isOpen) return null;

  // Choose style schemes based on variant
  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          icon: <Trash2 className="w-6 h-6 text-rose-600" />,
          iconBg: 'bg-rose-50 border border-rose-100',
          confirmBtn: 'bg-rose-600 hover:bg-rose-700 text-white focus:ring-rose-500',
          borderAccent: 'border-l-4 border-l-rose-500'
        };
      case 'info':
        return {
          icon: <HelpCircle className="w-6 h-6 text-sky-600" />,
          iconBg: 'bg-sky-50 border border-sky-100',
          confirmBtn: 'bg-sky-600 hover:bg-sky-700 text-white focus:ring-sky-500',
          borderAccent: 'border-l-4 border-l-sky-500'
        };
      case 'warning':
      default:
        return {
          icon: <AlertTriangle className="w-6 h-6 text-amber-600" />,
          iconBg: 'bg-amber-50 border border-amber-100',
          confirmBtn: 'bg-amber-600 hover:bg-amber-700 text-white focus:ring-amber-500',
          borderAccent: 'border-l-4 border-l-amber-500'
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-150 flex items-center justify-center p-4" id="custom-confirm-modal-overlay">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />
      
      {/* Modal Card content */}
      <div 
        className={`relative bg-white w-full max-w-md rounded-2xl p-6 shadow-2xl border border-slate-100 transition-all transform scale-100 flex flex-col gap-4 text-left ${styles.borderAccent}`}
        id="custom-confirm-modal-card"
        role="dialog"
        aria-modal="true"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:bg-slate-50 hover:text-slate-600 transition-colors cursor-pointer"
          title="关闭"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Content Row */}
        <div className="flex gap-4 items-start">
          <div className={`p-3 rounded-xl flex-shrink-0 ${styles.iconBg}`}>
            {styles.icon}
          </div>
          <div className="space-y-1.5 flex-1 select-none">
            <h3 className="text-base font-sans font-bold text-slate-800 leading-snug">
              {title}
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed font-medium">
              {message}
            </p>
          </div>
        </div>

        {/* Footer Buttons Action */}
        <div className="flex items-center justify-end gap-2.5 mt-2 border-t border-slate-50 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-sans font-semibold rounded-xl transition-all border border-slate-200/40 cursor-pointer"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`px-4 py-2 text-xs font-sans font-semibold rounded-xl transition-all shadow-xs hover:shadow-md cursor-pointer ${styles.confirmBtn}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
