import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';

export default function DepartmentModal({ dept, isOpen, onClose }) {
  const { genPwd, saveDept, t } = useApp();
  const dialogRef = useRef(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (isOpen) {
      setName(dept ? dept.name : '');
      setUsername(dept ? dept.u : '');
      setPassword(dept ? dept.p : genPwd());
      setError('');
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [dept, genPwd, isOpen]);

  const handleSave = () => {
    const err = saveDept(dept ? dept.id : '', { name, u: username, p: password });
    if (err) {
      setError(err);
      return;
    }
    onClose();
  };

  return (
    <dialog ref={dialogRef} id="dlg" onCancel={onClose}>
      <h3 style={{ fontSize: '20px' }}>{t(dept ? 'Edit department' : 'Add department')}</h3>
      <label htmlFor="dn">{t('Department name')}</label>
      <input id="dn" value={name} onChange={(e) => setName(e.target.value)} />

      <label htmlFor="du">{t('Username')}</label>
      <input id="du" value={username} onChange={(e) => setUsername(e.target.value)} />

      <label htmlFor="dp">{t('Password')}</label>
      <div className="row" style={{ flexWrap: 'nowrap' }}>
        <input id="dp" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="button" className="btn" onClick={() => setPassword(genPwd())}>
          {t('Generate')}
        </button>
      </div>

      <div className="err" id="derr">
        {error}
      </div>

      <div className="row" style={{ justifyContent: 'flex-end', marginTop: '8px' }}>
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
        <button type="button" className="btn p" onClick={handleSave}>
          {t(dept ? 'Save changes' : 'Create portal')}
        </button>
      </div>
    </dialog>
  );
}
