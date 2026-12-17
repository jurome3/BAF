import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { UserAccount } from '../types/dga';
import { DGA_EMBLEM_URL } from '../data/seedAgents';
import { GB_CREST_URL } from './OfficialDGACard';
import { loginWithSupabase, registerWithSupabase } from '../utils/supabaseApi';

interface LoginScreenProps {
  users: UserAccount[];
  supabaseConfigured?: boolean;
  onLoginSuccess: (user: UserAccount) => void;
  onSupabaseLoginSuccess?: (user: UserAccount, token: string) => void;
}

function getInitials(name: string): string {
  const cleaned = name
    .replace(/^(Dr\.|Dra\.|Insp\.|Ag\.|Maj\.|Cap\.)\s+/i, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  users,
  supabaseConfigured = false,
  onLoginSuccess,
  onSupabaseLoginSuccess,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(
    supabaseConfigured ? '' : users[0]?.email || 'direcao@alfandegas.gw'
  );
  const [password, setPassword] = useState(supabaseConfigured ? '' : 'dga2026');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [forgotInfo, setForgotInfo] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const normalizedEmail = email.trim().toLowerCase();

    if (supabaseConfigured && onSupabaseLoginSuccess) {
      setSubmitting(true);
      try {
        if (authMode === 'register') {
          const result = await registerWithSupabase(fullName.trim(), normalizedEmail, password);
          if (result.token && result.user) {
            onSupabaseLoginSuccess(result.user, result.token);
            return;
          }
          setNotice(
            result.message ||
              'Conta criada. Verifique o seu email no Supabase para confirmar o acesso.'
          );
          setAuthMode('login');
          return;
        }

        const { token, user } = await loginWithSupabase(normalizedEmail, password);
        onSupabaseLoginSuccess(user, token);
        return;
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Credenciais inválidas. Verifique o email e a palavra-passe.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const matched = users.find(
      (u) => u.email.toLowerCase() === normalizedEmail && (u.password || 'dga2026') === password
    );
    if (!matched) {
      setError(
        'Credenciais inválidas. Verifique o email e a palavra-passe ou use o Modo de Demonstração.'
      );
      return;
    }
    onLoginSuccess({ ...matched, lastLoginAt: new Date().toISOString() });
  };

  const handleDemoLogin = (role: UserAccount['role'] = 'SUPER_ADMIN') => {
    const demoUser = users.find((u) => u.role === role) || users[0];
    if (demoUser) {
      onLoginSuccess({ ...demoUser, lastLoginAt: new Date().toISOString() });
    }
  };

  const emailFloating = emailFocused || email.length > 0;
  const passwordFloating = passwordFocused || password.length > 0;

  return (
    <div className="min-h-screen bg-[#F3F6FB] flex flex-col justify-between relative overflow-hidden">
      {/* Top Guinea-Bissau Tricolor Flag Ribbon with Stars */}
      <div
        aria-hidden="true"
        className="relative z-20 h-3 w-full grid grid-cols-3 shrink-0"
      >
        <div className="bg-[#D8111F] flex items-center justify-center">
          <span className="text-[9px] leading-none text-[#0F172A] select-none">★</span>
        </div>
        <div className="bg-[#FCD116] flex items-center justify-center">
          <span className="text-[9px] leading-none text-[#0F172A] select-none">★</span>
        </div>
        <div className="bg-[#008E3B] flex items-center justify-center">
          <span className="text-[9px] leading-none text-[#0F172A] select-none">★</span>
        </div>
      </div>

      {/* Subtle Architectural Side Geometric Rails + Crest Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-y-3 left-0 w-16 opacity-[0.06] border-r border-slate-400"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #0F2A56 0 1px, transparent 1px 16px), repeating-linear-gradient(-45deg, #0F2A56 0 1px, transparent 1px 16px)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none hidden lg:block absolute inset-y-3 right-0 w-16 opacity-[0.06] border-l border-slate-400"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #0F2A56 0 1px, transparent 1px 16px), repeating-linear-gradient(-45deg, #0F2A56 0 1px, transparent 1px 16px)',
        }}
      />
      <img
        src={GB_CREST_URL}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none hidden md:block absolute top-14 right-16 w-72 h-72 object-contain opacity-[0.06]"
      />

      {/* Centered Content Container */}
      <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-4 py-8">
        <div className="w-full max-w-[448px]">
          {/* Institutional Circular Crest + Header Lockup */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-24 h-24 rounded-full bg-white border-2 border-[#E3CE96] shadow-[0_8px_24px_-6px_rgba(15,42,86,0.16)] p-2 mb-4 flex items-center justify-center overflow-hidden">
              <img
                src={DGA_EMBLEM_URL}
                alt="Brasão da Brigada de Acção Fiscal"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-full"
              />
            </div>

            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#B8860B] mb-1">
              REPÚBLICA DA GUINÉ-BISSAU
            </p>
            <h1 className="font-display text-2xl sm:text-[27px] font-extrabold tracking-tight text-[#0B1D3B] text-balance leading-tight">
              Brigada de Acção Fiscal (BAF)
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Sistema de Gestão de Cartões e Efetivo
            </p>
          </div>

          {/* Material Design 3 Elevated Surface Card */}
          <div className="bg-white rounded-[28px] border border-slate-200/80 shadow-[0_14px_38px_-14px_rgba(15,42,86,0.14)] p-6 sm:p-8">
            {/* M3 Header Row */}
            <div className="flex items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E8F0FE] text-[#1A56DB] flex items-center justify-center shrink-0">
                  <Lock className="w-4.5 h-4.5" />
                </div>
                <h2 className="font-display text-lg font-bold text-[#0F2A56]">
                  {supabaseConfigured && authMode === 'register'
                    ? 'Criar Conta'
                    : 'Iniciar Sessão'}
                </h2>
              </div>
              {supabaseConfigured && (
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setNotice('');
                    setAuthMode((prev) => (prev === 'login' ? 'register' : 'login'));
                  }}
                  className="text-xs font-semibold text-[#1A56DB] hover:underline cursor-pointer"
                >
                  {authMode === 'login' ? 'Criar conta' : 'Já tenho conta'}
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {supabaseConfigured && authMode === 'register' && (
                <div>
                  <label
                    htmlFor="register-name"
                    className="block text-xs font-medium text-[#49454F] mb-1.5"
                  >
                    Nome Completo
                  </label>
                  <input
                    id="register-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex.: Insp. Julinho Mesquita"
                    className="w-full h-[50px] px-3.5 rounded-[12px] border border-[#79747E]/65 focus:border-2 focus:border-[#1A56DB] bg-white text-[15px] text-[#1C1B1F] focus:outline-none"
                  />
                </div>
              )}

              {/* M3 Outlined TextField: Email Institucional */}
              <div className="relative">
                <label
                  htmlFor="login-email"
                  className={`pointer-events-none absolute transition-all duration-150 px-1.5 bg-white z-10 ${
                    emailFloating
                      ? `-top-2.5 left-3 text-xs font-medium ${
                          emailFocused ? 'text-[#1A56DB]' : 'text-[#49454F]'
                        }`
                      : 'top-1/2 -translate-y-1/2 left-10 text-sm text-[#49454F]'
                  }`}
                >
                  Email Institucional
                </label>

                <div
                  className={`relative flex items-center h-[54px] rounded-[12px] bg-white transition-all ${
                    emailFocused
                      ? 'border-2 border-[#1A56DB]'
                      : 'border border-[#79747E]/65 hover:border-[#1C1B1F]'
                  }`}
                >
                  <Mail
                    className={`w-[18px] h-[18px] ml-3.5 shrink-0 transition-colors ${
                      emailFocused ? 'text-[#1A56DB]' : 'text-[#49454F]'
                    }`}
                  />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={emailFloating ? 'utilizador@baf.gw' : ''}
                    className="w-full h-full px-3 bg-transparent text-[15px] text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none rounded-[12px]"
                  />
                </div>
              </div>

              {/* M3 Outlined TextField: Palavra-passe */}
              <div>
                <div className="relative">
                  <label
                    htmlFor="login-password"
                    className={`pointer-events-none absolute transition-all duration-150 px-1.5 bg-white z-10 ${
                      passwordFloating
                        ? `-top-2.5 left-3 text-xs font-medium ${
                            passwordFocused ? 'text-[#1A56DB]' : 'text-[#49454F]'
                          }`
                        : 'top-1/2 -translate-y-1/2 left-10 text-sm text-[#49454F]'
                    }`}
                  >
                    Palavra-passe
                  </label>

                  <div
                    className={`relative flex items-center h-[54px] rounded-[12px] bg-white transition-all ${
                      passwordFocused
                        ? 'border-2 border-[#1A56DB]'
                        : 'border border-[#79747E]/65 hover:border-[#1C1B1F]'
                    }`}
                  >
                    <Lock
                      className={`w-[18px] h-[18px] ml-3.5 shrink-0 transition-colors ${
                        passwordFocused ? 'text-[#1A56DB]' : 'text-[#49454F]'
                      }`}
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={supabaseConfigured && authMode === 'register' ? 6 : undefined}
                      value={password}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={passwordFloating ? '••••••••' : ''}
                      className="w-full h-full pl-3 pr-11 bg-transparent text-[15px] text-[#1C1B1F] placeholder:text-slate-400 focus:outline-none rounded-[12px]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full text-[#49454F] hover:bg-slate-100 hover:text-[#1C1B1F] transition cursor-pointer"
                      aria-label="Mostrar ou ocultar palavra-passe"
                    >
                      {showPassword ? (
                        <EyeOff className="w-[18px] h-[18px]" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setForgotInfo((prev) => !prev)}
                    className="text-xs font-semibold text-[#1A56DB] hover:underline cursor-pointer"
                  >
                    Esqueceu a palavra-passe?
                  </button>
                </div>

                {forgotInfo && (
                  <p className="mt-2 rounded-xl bg-[#EEF4FC] border border-[#C6D5EA] px-3 py-2 text-[11.5px] text-[#0F2A56]">
                    Contacte o Super Administrador da BAF nas Definições ou utilize um perfil em
                    cache local abaixo para acesso imediato.
                  </p>
                )}
              </div>

              {notice && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800 font-medium">
                  {notice}
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
                  {error}
                </div>
              )}

              {/* M3 Filled Pill Primary Button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-12 rounded-full bg-[#071D41] hover:bg-[#0F2A56] disabled:opacity-60 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition shadow-sm cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'A autenticar...'
                    : supabaseConfigured && authMode === 'register'
                    ? 'Criar Conta no Supabase'
                    : 'Entrar no Sistema'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Subtle M3 Divider */}
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400 font-medium">Acesso Rápido Offline</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {/* M3 Tonal Pill Secondary Button */}
            <button
              type="button"
              onClick={() => handleDemoLogin('SUPER_ADMIN')}
              className="w-full h-11 rounded-full bg-[#EAF0F9] hover:bg-[#DFE8F6] text-[#0B1D3B] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[#B8860B]" />
              <span>Modo de Demonstração</span>
            </button>

            {/* Cached Local Profiles (M3 Surface Tonal Cards) */}
            <div className="mt-5 pt-4 border-t border-slate-100">
              <p className="text-xs font-medium text-slate-600 mb-3">
                Perfis em cache local (arranque instantâneo):
              </p>
              <div className="grid grid-cols-1 gap-2">
                {users.slice(0, 3).map((u) => {
                  const roleBadge =
                    u.role === 'SUPER_ADMIN'
                      ? {
                          label: 'Super Admin',
                          cls: 'bg-[#FBF0D1] text-[#8A6108]',
                        }
                      : u.role === 'ADMIN'
                      ? {
                          label: 'Admin',
                          cls: 'bg-[#E5E9F0] text-[#334155]',
                        }
                      : {
                          label: 'Agente',
                          cls: 'bg-[#DCFCE7] text-[#15803D]',
                        };

                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        onLoginSuccess({ ...u, lastLoginAt: new Date().toISOString() })
                      }
                      className="w-full text-left px-3.5 py-2.5 rounded-2xl bg-[#F7F9FC] hover:bg-[#EEF3FB] border border-slate-200/80 flex items-center justify-between gap-3 transition cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-9 h-9 rounded-full bg-[#DCE7FA] text-[#1A56DB] font-display text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(u.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#0F2A56] truncate">
                            {u.name}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">{u.email}</p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${roleBadge.cls}`}
                      >
                        {roleBadge.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Institutional Footer */}
      <footer className="relative z-10 pb-5 px-4 text-center">
        <p className="text-xs text-slate-500">
          Brigada de Acção Fiscal (BAF) · Ministério das Finanças · República da Guiné-Bissau
        </p>
      </footer>
    </div>
  );
};
