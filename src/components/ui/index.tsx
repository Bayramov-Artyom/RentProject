import React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'gold' | 'secondary' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  children: React.ReactNode;
}

export function Button({ variant = 'primary', size = 'md', className, children, ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed relative overflow-hidden';
  const variants = {
    primary: 'btn-premium focus:ring-[#1e3a5f]',
    gold: 'btn-gold focus:ring-[#d4a853]',
    secondary: 'bg-[#f4f1ea] text-[#1e293b] hover:bg-[#e8e4dc] focus:ring-[#d4a853] border border-[#e2ddd4]',
    danger: 'bg-gradient-to-br from-red-600 to-red-700 text-white hover:from-red-700 hover:to-red-800 focus:ring-red-500 hover:shadow-lg hover:shadow-red-500/20',
    ghost: 'text-[#64748b] hover:bg-[#f4f1ea] hover:text-[#0f1729] focus:ring-[#d4a853]',
    outline: 'border-[1.5px] border-[#e2ddd4] text-[#1e293b] hover:border-[#d4a853] hover:bg-[#faf8f3] focus:ring-[#d4a853] transition-all duration-300',
  };
  const sizes = {
    sm: 'px-3.5 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-7 py-3 text-sm',
  };
  return (
    <button className={cn(base, variants[variant], sizes[size], className)} {...props}>
      {children}
    </button>
  );
}

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, className, id, ...props }: InputProps) {
  return (
    <div className="w-full">
      {label && <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">{label}</label>}
      <input
        id={id}
        className={cn(
          'input-premium w-full px-4 py-2.5 rounded-lg text-sm',
          error ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : '',
          className
        )}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-red-600 font-medium">{error}</p>}
    </div>
  );
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, className, id, ...props }: TextareaProps) {
  return (
    <div className="w-full">
      {label && <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">{label}</label>}
      <textarea
        id={id}
        className={cn(
          'input-premium w-full px-4 py-2.5 rounded-lg text-sm resize-none',
          error ? 'border-red-300' : '',
          className
        )}
        {...props}
      />
      {error && <p className="mt-1.5 text-xs text-red-600 font-medium">{error}</p>}
    </div>
  );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export function Select({ label, error, options, className, id, ...props }: SelectProps) {
  return (
    <div className="w-full">
      {label && <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-[#64748b] mb-1.5">{label}</label>}
      <select
        id={id}
        className={cn(
          'input-premium w-full px-4 py-2.5 rounded-lg text-sm bg-white cursor-pointer appearance-none',
          'bg-[url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'12\' viewBox=\'0 0 12 12\'%3E%3Cpath fill=\'%2364748b\' d=\'M6 8L1 3h10z\'/%3E%3C/svg%3E")] bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-10',
          error ? 'border-red-300' : '',
          className
        )}
        {...props}
      >
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      {error && <p className="mt-1.5 text-xs text-red-600 font-medium">{error}</p>}
    </div>
  );
}

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'yellow' | 'blue' | 'green' | 'red' | 'orange' | 'gray' | 'purple' | 'gold' | 'navy';
  className?: string;
  pulse?: boolean;
}

export function Badge({ children, variant = 'gray', className, pulse }: BadgeProps) {
  const variants = {
    yellow: 'bg-amber-50 text-amber-800 border-amber-200',
    blue: 'bg-sky-50 text-sky-800 border-sky-200',
    green: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    red: 'bg-rose-50 text-rose-800 border-rose-200',
    orange: 'bg-orange-50 text-orange-800 border-orange-200',
    gray: 'bg-slate-50 text-slate-700 border-slate-200',
    purple: 'bg-violet-50 text-violet-800 border-violet-200',
    gold: 'bg-gradient-to-r from-amber-50 to-yellow-50 text-amber-900 border-amber-300',
    navy: 'bg-gradient-to-r from-slate-800 to-slate-700 text-white border-slate-600',
  };
  return (
    <span className={cn(
      'inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold border tracking-wide',
      variants[variant],
      pulse && 'badge-pulse',
      className
    )}>
      {children}
    </span>
  );
}

interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  premium?: boolean;
}

export function Card({ children, className, onClick, premium }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-xl overflow-hidden',
        premium ? 'card-premium' : 'bg-white border border-[#e8e4dc] shadow-sm',
        onClick && 'cursor-pointer',
        className
      )}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}

export function Modal({ isOpen, onClose, title, children }: ModalProps) {
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Портал в body: анимации с transform у родителей ломают position: fixed.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 animate-fade-in">
      <div className="absolute inset-0 bg-[#0f1729]/60 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" className="relative bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col animate-scale-in border border-[#e8e4dc]">
        <div className="flex items-center justify-between p-5 border-b border-[#f4f1ea] shrink-0">
          <div>
            <div className="accent-line mb-2" />
            <h3 className="text-lg font-bold text-[#0f1729]">{title}</h3>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg text-[#64748b] hover:bg-[#f4f1ea] hover:text-[#0f1729] transition-all">
            <span className="text-xl leading-none">&times;</span>
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
