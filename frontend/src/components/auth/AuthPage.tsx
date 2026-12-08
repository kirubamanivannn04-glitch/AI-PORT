import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Box,
  CloudSun,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  Ship,
  Thermometer,
  UserPlus,
  Waves,
  Wind,
} from 'lucide-react';
import { apiFetch, setToken } from '../../api/client';
import { EnvironmentPayload, User } from '../../types/maritime';
import { PortPulseLogo } from '../common/PortPulseLogo';

interface AuthPageProps {
  onSuccess: (user: User) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

type AuthMode = 'login' | 'register' | 'reset' | 'admin';

export const AuthPage: React.FC<AuthPageProps> = ({ onSuccess }) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('operator@portpulse.io');
  const [password, setPassword] = useState('PortPulse#2026');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoResetCode, setDemoResetCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [env, setEnv] = useState<EnvironmentPayload | null>(null);

  useEffect(() => {
    const fetchEnv = () => {
      apiFetch<EnvironmentPayload>('/api/environment/public')
        .then((data) => setEnv(data))
        .catch(() => {});
    };
    fetchEnv();
    const id = setInterval(fetchEnv, 60000);
    return () => clearInterval(id);
  }, []);

  const chennai = env?.ports?.INMAA;
  const windMs = chennai ? (chennai.wind_speed_kn * 0.514444).toFixed(1) : '12.5';
  const waveM = chennai ? chennai.wave_height_m.toFixed(1) : '1.8';
  const tempC = chennai ? chennai.sea_temp_c.toFixed(1) : '28.4';
  const visKm = chennai ? chennai.visibility_km.toFixed(0) : '10';
  const updatedStr = env?.last_updated
    ? new Date(env.last_updated).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Live Sync...';

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setMessage(null);
    if (next === 'admin') {
      setEmail('admin@portpulse.io');
      setPassword('AdminPulse#2026');
    } else if (next === 'login') {
      setEmail('operator@portpulse.io');
      setPassword('PortPulse#2026');
    } else {
      setEmail('');
      setPassword('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (mode === 'login' || mode === 'admin') {
        const res = await apiFetch<{ access_token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password, admin_portal: mode === 'admin' }),
        });
        setToken(res.access_token);
        onSuccess(res.user);
      } else if (mode === 'register') {
        const res = await apiFetch<{ access_token: string; user: User }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, full_name: fullName, password }),
        });
        setToken(res.access_token);
        onSuccess(res.user);
      } else if (mode === 'reset') {
        if (!resetToken) {
          const res = await apiFetch<{ message: string; demo_reset_token: string | null }>(
            '/api/auth/password-reset/request',
            {
              method: 'POST',
              body: JSON.stringify({ email }),
            }
          );
          setMessage(res.message);
          if (res.demo_reset_token) {
            setDemoResetCode(res.demo_reset_token);
            setResetToken(res.demo_reset_token);
          }
        } else {
          const res = await apiFetch<{ message: string }>('/api/auth/password-reset/confirm', {
            method: 'POST',
            body: JSON.stringify({ token: resetToken, new_password: newPassword }),
          });
          setMessage(res.message);
          setDemoResetCode(null);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ access_token: string; user: User }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({
          demo_email: 'capt.google@portpulse.io',
          demo_name: 'Capt. Elena Brooks (Google OAuth)',
        }),
      });
      setToken(res.access_token);
      onSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Google sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const features = [
    { icon: <Box size={22} color="#082B43" />, label: 'Live\n3D Ocean' },
    { icon: <CloudSun size={22} color="#082B43" />, label: 'Real-Time\nWeather' },
    { icon: <BarChart3 size={22} color="#082B43" />, label: 'Smart\nPrediction' },
    { icon: <Ship size={22} color="#082B43" />, label: 'Port\nMonitoring' },
    { icon: <Bell size={22} color="#082B43" />, label: 'Instant\nAlerts' },
  ];

  return (
    <div
      style={{
        minHeight: '100vh',
        position: 'relative',
        backgroundImage: `linear-gradient(105deg, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0.05) 38%, rgba(0, 0, 0, 0) 65%), url('./ocean-landing.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '28px clamp(20px, 4vw, 56px)',
      }}
    >
      {/* Top Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <PortPulseLogo showTagline lightText={false} />
      </div>

      {/* Main Split Content */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
          alignItems: 'center',
          gap: 36,
          margin: '24px 0',
        }}
      >
        {/* Left Hero */}
        <div style={{ maxWidth: 600 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: '#082B43',
              marginBottom: 4,
            }}
          >
            AI-POWERED MARITIME INTELLIGENCE
          </div>
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(44px, 5.5vw, 68px)',
              fontWeight: 800,
              fontStyle: 'italic',
              lineHeight: 0.98,
              letterSpacing: '-0.01em',
              marginBottom: 10,
              display: 'flex',
              gap: 14,
              flexWrap: 'wrap',
            }}
          >
            <span style={{ color: '#082B43' }}>PORT</span>
            <span
              style={{
                background: 'linear-gradient(90deg, #1D6FE8 0%, #7C3AED 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              PULSE
            </span>
          </h1>
          <div style={{ fontSize: 'clamp(18px, 2vw, 24px)', fontWeight: 600, color: '#082B43', fontStyle: 'italic', marginBottom: 28 }}>
            Real-Time Ocean. Smarter Decisions.
          </div>

          {/* 5 Circular Glass Feature Icons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 22 }}>
            {features.map((f) => (
              <div key={f.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                <div
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: '50%',
                    background: 'rgba(255, 255, 255, 0.56)',
                    backdropFilter: 'blur(12px)',
                    border: '1.5px solid rgba(255, 255, 255, 0.85)',
                    boxShadow: '0 8px 20px rgba(8, 43, 67, 0.14)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {f.icon}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: '#082B43',
                    textAlign: 'center',
                    whiteSpace: 'pre-line',
                    lineHeight: 1.2,
                    textShadow: '0 1px 6px rgba(255,255,255,0.85)',
                  }}
                >
                  {f.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Glassmorphism Login Card */}
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div
            style={{
              width: '100%',
              maxWidth: 400,
              padding: '28px 26px',
              borderRadius: 24,
              background: 'rgba(226, 241, 252, 0.54)',
              backdropFilter: 'blur(22px)',
              WebkitBackdropFilter: 'blur(22px)',
              border: '1.5px solid rgba(255, 255, 255, 0.65)',
              boxShadow: '0 22px 54px rgba(8, 43, 67, 0.28)',
              color: '#082B43',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
              <PortPulseLogo stacked compact lightText={false} />
            </div>

            <div style={{ textAlign: 'center', marginBottom: 18 }}>
              <h2 className="font-display" style={{ fontSize: 22, fontWeight: 700, color: '#082B43', marginBottom: 3 }}>
                {mode === 'login' && 'Welcome Back'}
                {mode === 'register' && 'Create Account'}
                {mode === 'reset' && 'Reset Password'}
                {mode === 'admin' && 'Admin Login'}
              </h2>
              <p style={{ fontSize: 12.5, color: '#1E3A5F' }}>
                {mode === 'login' && 'Sign in to continue your maritime journey'}
                {mode === 'register' && 'Register as a Maritime Operator'}
                {mode === 'reset' && 'Recover your PORT PULSE access'}
                {mode === 'admin' && 'Harbour Master Administrator Portal'}
              </p>
            </div>

            {error && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'rgba(230, 75, 75, 0.16)',
                  border: '1px solid #E64B4B',
                  color: '#991b1b',
                  fontSize: 12,
                  marginBottom: 12,
                }}
              >
                {error}
              </div>
            )}

            {message && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'rgba(14, 138, 199, 0.16)',
                  border: '1px solid #0E8AC7',
                  color: '#082B43',
                  fontSize: 12,
                  marginBottom: 12,
                }}
              >
                {message}
                {demoResetCode && (
                  <div className="font-mono" style={{ marginTop: 4, fontSize: 11 }}>
                    Token: {demoResetCode}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              {mode === 'register' && (
                <div style={{ position: 'relative' }}>
                  <UserPlus size={15} color="#475569" style={{ position: 'absolute', left: 15, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type="text"
                    required
                    placeholder="Full Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '11px 16px 11px 40px',
                      borderRadius: 999,
                      border: '1px solid rgba(255, 255, 255, 0.85)',
                      background: 'rgba(255, 255, 255, 0.82)',
                      color: '#082B43',
                      fontSize: 13,
                      outline: 'none',
                    }}
                  />
                </div>
              )}

              <div style={{ position: 'relative' }}>
                <Mail size={15} color="#475569" style={{ position: 'absolute', left: 15, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="email"
                  required
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 16px 11px 40px',
                    borderRadius: 999,
                    border: '1px solid rgba(255, 255, 255, 0.85)',
                    background: 'rgba(255, 255, 255, 0.82)',
                    color: '#082B43',
                    fontSize: 13,
                    outline: 'none',
                  }}
                />
              </div>

              {mode !== 'reset' && (
                <div style={{ position: 'relative' }}>
                  <Lock size={15} color="#475569" style={{ position: 'absolute', left: 15, top: '50%', transform: 'translateY(-50%)' }} />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '11px 40px 11px 40px',
                      borderRadius: 999,
                      border: '1px solid rgba(255, 255, 255, 0.85)',
                      background: 'rgba(255, 255, 255, 0.82)',
                      color: '#082B43',
                      fontSize: 13,
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: 14,
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#334155',
                      cursor: 'pointer',
                      display: 'flex',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              )}

              {mode === 'reset' && resetToken && (
                <>
                  <input
                    className="font-mono"
                    type="text"
                    required
                    placeholder="Reset Token"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '11px 16px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.85)',
                      background: 'rgba(255,255,255,0.85)',
                      color: '#082B43',
                      fontSize: 12,
                      outline: 'none',
                    }}
                  />
                  <input
                    type="password"
                    required
                    placeholder="New Password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '11px 16px',
                      borderRadius: 999,
                      border: '1px solid rgba(255,255,255,0.85)',
                      background: 'rgba(255,255,255,0.85)',
                      color: '#082B43',
                      fontSize: 13,
                      outline: 'none',
                    }}
                  />
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                style={{
                  marginTop: 4,
                  width: '100%',
                  padding: '12px 18px',
                  borderRadius: 999,
                  border: 'none',
                  background: 'linear-gradient(90deg, #0E8AC7 0%, #3B5BDB 52%, #7C3AED 100%)',
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  boxShadow: '0 8px 20px rgba(59, 91, 219, 0.35)',
                }}
              >
                {loading
                  ? 'Authenticating...'
                  : mode === 'login'
                  ? 'Sign In'
                  : mode === 'admin'
                  ? 'Admin Sign In'
                  : mode === 'register'
                  ? 'Create Account'
                  : resetToken
                  ? 'Update Password'
                  : 'Send Reset Token'}
                <ArrowRight size={16} />
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0', color: '#334155', fontSize: 12, fontWeight: 500 }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(8, 43, 67, 0.18)' }} />
              Or
              <div style={{ flex: 1, height: 1, background: 'rgba(8, 43, 67, 0.18)' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '10px 16px',
                  borderRadius: 999,
                  border: 'none',
                  background: '#FFFFFF',
                  color: '#082B43',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 9,
                  boxShadow: '0 4px 12px rgba(8, 43, 67, 0.12)',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                </svg>
                Continue with Google
              </button>

              {mode !== 'register' ? (
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  style={{
                    width: '100%',
                    padding: '9px 16px',
                    borderRadius: 999,
                    border: '1px solid rgba(255, 255, 255, 0.72)',
                    background: 'rgba(255, 255, 255, 0.24)',
                    color: '#082B43',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <UserPlus size={15} /> Register
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  style={{
                    width: '100%',
                    padding: '9px 16px',
                    borderRadius: 999,
                    border: '1px solid rgba(255, 255, 255, 0.72)',
                    background: 'rgba(255, 255, 255, 0.24)',
                    color: '#082B43',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Back to Sign In
                </button>
              )}

              {mode !== 'reset' && (
                <button
                  type="button"
                  onClick={() => switchMode('reset')}
                  style={{
                    width: '100%',
                    padding: '9px 16px',
                    borderRadius: 999,
                    border: '1px solid rgba(255, 255, 255, 0.72)',
                    background: 'rgba(255, 255, 255, 0.24)',
                    color: '#082B43',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <KeyRound size={15} /> Reset Password
                </button>
              )}
            </div>

            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <button
                type="button"
                onClick={() => switchMode(mode === 'admin' ? 'login' : 'admin')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#0E4C75',
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  textDecoration: 'underline',
                }}
              >
                <ShieldCheck size={14} />
                {mode === 'admin' ? 'Back to Operator Login' : 'Admin Login'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Left Live Ocean Environment Bar (Real-Time Telemetry) */}
      <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
        <div
          style={{
            padding: '14px 22px',
            borderRadius: 18,
            background: 'rgba(8, 43, 67, 0.74)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            border: '1px solid rgba(185, 221, 244, 0.30)',
            color: '#F4F8FC',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 20,
            boxShadow: '0 12px 32px rgba(4, 18, 30, 0.35)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 600 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: env?.is_demo ? '#fbbf24' : '#22c55e',
                  boxShadow: env?.is_demo ? '0 0 8px #fbbf24' : '0 0 8px #22c55e',
                }}
              />
              {env?.is_demo ? 'Ocean Environment (DEMO)' : 'Live Ocean Environment'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Wind size={18} color="#B9DDF4" />
                <div>
                  <div style={{ fontSize: 10.5, color: '#B9DDF4' }}>Wind Speed</div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{windMs} m/s</div>
                </div>
              </div>

              <div style={{ width: 1, height: 28, background: 'rgba(185, 221, 244, 0.22)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Waves size={18} color="#32C5C7" />
                <div>
                  <div style={{ fontSize: 10.5, color: '#B9DDF4' }}>Wave Height</div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{waveM} m</div>
                </div>
              </div>

              <div style={{ width: 1, height: 28, background: 'rgba(185, 221, 244, 0.22)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Thermometer size={18} color="#B9DDF4" />
                <div>
                  <div style={{ fontSize: 10.5, color: '#B9DDF4' }}>Temp</div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{tempC} °C</div>
                </div>
              </div>

              <div style={{ width: 1, height: 28, background: 'rgba(185, 221, 244, 0.22)' }} />

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Eye size={18} color="#B9DDF4" />
                <div>
                  <div style={{ fontSize: 10.5, color: '#B9DDF4' }}>Visibility</div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{visKm} km</div>
                </div>
              </div>
            </div>
          </div>

          <div style={{ width: 1, height: 42, background: 'rgba(185, 221, 244, 0.25)' }} />

          <div style={{ fontSize: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, marginBottom: 3 }}>
              <MapPin size={14} color="#32C5C7" /> Chennai Port
            </div>
            <div style={{ fontSize: 10.5, color: '#B9DDF4' }}>Last Updated:</div>
            <div className="font-mono" style={{ fontSize: 11, fontWeight: 600 }}>{updatedStr}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
