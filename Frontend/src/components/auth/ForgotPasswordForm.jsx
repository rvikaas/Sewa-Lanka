import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';

export default function ForgotPasswordForm({ onBack }) {
  const { state, updateState, showToast, t } = useApp();
  const [step, setStep] = useState(1);
  const [phone, setPhone] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSendOtp = (e) => {
    e.preventDefault();
    const ph = phone.trim();
    const citizen = state.citizens.find((c) => c.phone === ph);
    if (!citizen) {
      setError(t('No account found for that mobile number.'));
      return;
    }
    const otp = String(100000 + Math.floor(Math.random() * 900000));
    setGeneratedOtp(otp);
    setError('');
    setStep(2);
    showToast(`Demo OTP: ${otp}`);
  };

  const handleReset = (e) => {
    e.preventDefault();
    if (otpInput.trim() !== generatedOtp) {
      setError(t('Incorrect OTP code.'));
      return;
    }
    if (newPassword.length < 8) {
      setError(t('Password must be at least 8 characters.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('Passwords do not match.'));
      return;
    }
    const targetPhone = phone.trim();
    updateState((prev) => ({
      ...prev,
      citizens: prev.citizens.map((c) => (c.phone === targetPhone ? { ...c, p: newPassword } : c)),
    }));
    showToast('Password changed. Sign in with your new password.');
    onBack();
  };

  if (step === 1) {
    return (
      <form onSubmit={handleSendOtp}>
        <h3 style={{ marginBottom: '4px' }}>{t('Reset password')}</h3>
        <label htmlFor="fp_p">{t('Mobile number')}</label>
        <input
          id="fp_p"
          inputMode="numeric"
          maxLength={10}
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <div className="err" id="err" role="alert">
          {error}
        </div>
        <button type="submit" className="btn s" style={{ width: '100%', marginTop: '6px' }}>
          {t('Send OTP')}
        </button>
        <button type="button" className="lk" onClick={onBack}>
          {t('Back to sign in')}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleReset}>
      <h3 style={{ marginBottom: '4px' }}>{t('Reset password')}</h3>
      <label htmlFor="fp_o">{t('OTP code')}</label>
      <input
        id="fp_o"
        inputMode="numeric"
        maxLength={6}
        required
        value={otpInput}
        onChange={(e) => setOtpInput(e.target.value)}
      />
      <label htmlFor="fp_n">{t('New password (8 or more characters)')}</label>
      <input
        id="fp_n"
        type={showPassword ? 'text' : 'password'}
        minLength={8}
        required
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
      />
      <button
        type="button"
        className="lk"
        onClick={() => setShowPassword((visible) => !visible)}
        aria-controls="fp_n"
        aria-label={t(showPassword ? 'Hide password' : 'Show password')}
      >
        {t(showPassword ? 'Hide password' : 'Show password')}
      </button>
      <label htmlFor="fp_n2">{t('Confirm password')}</label>
      <input
        id="fp_n2"
        type={showConfirmPassword ? 'text' : 'password'}
        minLength={8}
        required
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
      />
      <button
        type="button"
        className="lk"
        onClick={() => setShowConfirmPassword((visible) => !visible)}
        aria-controls="fp_n2"
        aria-label={t(showConfirmPassword ? 'Hide password' : 'Show password')}
      >
        {t(showConfirmPassword ? 'Hide password' : 'Show password')}
      </button>
      <div className="err" id="err" role="alert">
        {error}
      </div>
      <button type="submit" className="btn s" style={{ width: '100%', marginTop: '6px' }}>
        {t('Reset password')}
      </button>
      <button type="button" className="lk" onClick={onBack}>
        {t('Back to sign in')}
      </button>
    </form>
  );
}
