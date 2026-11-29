'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
const CH = 512 * 1024;
const BLOCK_MSG = 'Трек был заблокирован по требованиям Роскомнадзора, поэтому его нельзя скачать и прослушать)';
const api = (u, o) => fetch(u, o).then(r => r.json());
const J = b => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) });
const post = async (u, b) => {
  const blob = b instanceof Blob;
  const r = await (await fetch(u, blob ? { method: 'POST', body: b } : J(b))).json();
  if (r.error) throw new Error(r.error);
  return r;
};
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const shrink = f => new Promise(r => { const i = new Image(); i.onload = () => { const s = Math.min(1, 600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * s; c.height = i.height * s; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); c.toBlob(r, 'image/jpeg', .85); }; i.src = URL.createObjectURL(f); });
const dur = f => new Promise(r => { const a = new Audio(URL.createObjectURL(f)); a.onloadedmetadata = () => r(Math.round(a.duration) || 0); a.onerror = () => r(0); });
const upImg = async f => f ? (await post('/api/admin/image', await shrink(f))).id : null;

// Собственные SVG-иконки
const I = {
  logo: [1, <><path d="M7 19a4.5 4.5 0 0 1-.7-8.95A6 6 0 0 1 17.9 9.4 4.8 4.8 0 0 1 17.5 19z" /><g fill="#121212"><rect x="8.6" y="12.5" width="1.8" height="4" rx=".9" /><rect x="11.1" y="10.5" width="1.8" height="6" rx=".9" /><rect x="13.6" y="13" width="1.8" height="3.5" rx=".9" /></g></>],
  home: [1, <path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />],
  search: [0, <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5.5 5.5" /></>],
  admin: [0, <><path d="M4 6h16M4 12h16M4 18h16" /><circle cx="9" cy="6" r="2" fill="#121212" /><circle cx="15" cy="12" r="2" fill="#121212" /><circle cx="8" cy="18" r="2" fill="#121212" /></>],
  user: [0, <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></>],
  play: [1, <path d="M7 4.5v15l13-7.5z" />],
  pause: [1, <><rect x="6" y="5" width="4" height="14" rx="1" /><rect x="14" y="5" width="4" height="14" rx="1" /></>],
  prev: [1, <><rect x="5" y="5" width="2.5" height="14" rx="1" /><path d="M19 5v14L9 12z" /></>],
  next: [1, <><rect x="16.5" y="5" width="2.5" height="14" rx="1" /><path d="M5 5v14l10-7z" /></>],
  block: [0, <><circle cx="12" cy="12" r="9" /><path d="m5.6 5.6 12.8 12.8" /></>],
  close: [0, <path d="M6 6l12 12M18 6 6 18" />],
  down: [0, <path d="m6 9 6 6 6-6" />],
  note: [0, <><path d="M9 18V5l11-2v13" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>],
};
const Ic = ({ n, s = 22 }) => { const [f, d] = I[n]; return <svg width={s} height={s} viewBox="0 0 24 24" fill={f ? 'currentColor' : 'none'} stroke={f ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>; };
const Cov = ({ id, s = 48, r = 4, gray }) => <div className={'cov' + (gray ? ' gray' : '')} style={{ width: s, height: s, borderRadius: r, backgroundImage: id ? `url(/api/image/${id})` : undefined }}>{!id && <Ic n="note" s={typeof s === 'number' ? Math.max(16, s * .4) : 40} />}</div>;

function Login({ load, done }) {
  const [f, setF] = useState({ username: '', password: '' }), [err, setErr] = useState('');
  const go = async action => { const r = await api('/api/auth', J({ action, ...f })); if (r.error) return setErr(r.error); await load(); done(); };
  return <div className="box"><h2>Вход</h2>
    <input placeholder="Ник" autoCapitalize="none" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} />
    <input type="password" placeholder="Пароль" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
    {err && <p style={{ color: '#e74c3c' }}>{err}</p>}
    <p style={{ display: 'flex', gap: 8, marginTop: 8 }}><button onClick={() => go('login')}>Войти</button><button className="sec" onClick={() => go('register')}>Регистрация</button></p></div>;
}

function Admin({ d, load, A, coverOf }) {
  const [msg, setMsg] = useState('');
  const [af, setAf] = useState({ name: '', file: null });
  const empty = { title: '', artist_id: '', genre: '', release_date: '', label: '', cover: null, files: [] };
  const [rf, setRf] = useState(empty);
  const run = async fn => { try { await fn(); await load(); } catch (e) { setMsg('Ошибка: ' + e.message); } };
  const addArtist = () => run(async () => {
    if (!af.name) throw new Error('Введи имя артиста');
    setMsg('Создаю артиста...');
    await post('/api/admin/artist', { name: af.name, image_id: await upImg(af.file) });
    setAf({ name: '', file: null }); setMsg('Артист создан');
  });
  const addRelease = () => run(async () => {
    const artist_id = +rf.artist_id;
    if (!artist_id || !rf.title || !rf.files.length) throw new Error('Выбери артиста, название и файлы');
    setMsg('Загружаю обложку...');
    const { id: album_id } = await post('/api/admin/album', { title: rf.title, artist_id, genre: rf.genre, release_date: rf.release_date, label: rf.label, cover_id: await upImg(rf.cover) });
    const files = [...rf.files];
    for (const [n, f] of files.entries()) {
      const { id } = await post('/api/admin/track', { title: f.name.replace(/\.[^.]+$/, ''), album_id, artist_id, duration: await dur(f), size: f.size, mime: f.type || 'audio/mpeg' });
      for (let i = 0; i * CH < f.size; i++) { setMsg(`Трек ${n + 1}/${files.length}: ${Math.min(100, Math.round(((i + 1) * CH / f.size) * 100))}%`); await post(`/api/admin/chunk?track=${id}&i=${i}`, f.slice(i * CH, (i + 1) * CH)); }
    }
    setRf(empty); setMsg('Релиз загружен');
  });
  return <div><h1>Админ-панель</h1>{msg && <p style={{ color: '#1db954', margin: '8px 0' }}>{msg}</p>}
    <div className="box"><h2>1. Новый артист</h2>
      <input placeholder="Имя артиста" value={af.name} onChange={e => setAf({ ...af, name: e.target.value })} />
      <small>Аватарка</small><input type="file" accept="image/*" onChange={e => setAf({ ...af, file: e.target.files[0] })} />
      <button onClick={addArtist}>Создать</button></div>
    <div className="box"><h2>2. Новый релиз</h2>
      <select value={rf.artist_id} onChange={e => setRf({ ...rf, artist_id: e.target.value })}><option value="">Артист...</option>{d.artists.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
      <input placeholder="Название альбома или сингла" value={rf.title} onChange={e => setRf({ ...rf, title: e.target.value })} />
      <input placeholder="Жанр" value={rf.genre} onChange={e => setRf({ ...rf, genre: e.target.value })} />
      <input type="date" value={rf.release_date} onChange={e => setRf({ ...rf, release_date: e.target.value })} />
      <input placeholder="Лейбл" value={rf.label} onChange={e => setRf({ ...rf, label: e.target.value })} />
      <small>Обложка</small><input type="file" accept="image/*" onChange={e => setRf({ ...rf, cover: e.target.files[0] })} />
      <small>Треки (mp3, m4a, ogg)</small><input type="file" accept="audio/*" multiple onChange={e => setRf({ ...rf, files: e.target.files })} />
      <button onClick={addRelease}>Загрузить</button></div>
    <h2>Модерация треков</h2>
    {d.tracks.map(t => <div key={t.id} className={'row adm' + (t.blocked ? ' off' : '')}>
      <Cov id={coverOf(t)} gray={t.blocked} /><div className="g"><b>{t.title}</b><small>{A(t.artist_id)?.name}</small></div>
      <button className={t.blocked ? '' : 'red'} onClick={() => run(() => post('/api/admin/block', { id: t.id, blocked: !t.blocked }))}><Ic n="block" s={16} />{t.blocked ? 'Разблокировать' : 'Заблокировать'}</button>
      <button className="sec" aria-label="Удалить" onClick={() => confirm('Удалить трек?') && run(() => post('/api/admin/delete', { id: t.id }))}><Ic n="close" s={16} /></button></div>)}
  </div>;
}

export default function App() {
  const [d, setD] = useState({ artists: [], albums: [], tracks: [], me: null });
  const [v, setV] = useState({ t: 'home' });
  const [q, setQ] = useState('');
  const [queue, setQueue] = useState([]);
  const [cur, setCur] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [full, setFull] = useState(false);
  const [toast, setToast] = useState('');
  const au = useRef();
  const load = useCallback(() => api('/api/library').then(setD), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (cur && au.current) { au.current.src = `/api/stream/${cur.id}`; au.current.play().catch(() => {}); } }, [cur]);
  const A = id => d.artists.find(x => x.id === id), B = id => d.albums.find(x => x.id === id);
  const coverOf = t => B(t.album_id)?.cover_id;
  const play = (t, list) => { if (t.blocked) return setToast(BLOCK_MSG); setQueue(list.filter(x => !x.blocked)); setCur(t); };
  const step = n => { const t = queue[queue.findIndex(x => x.id === cur?.id) + n]; if (t) setCur(t); };
  const toggle = () => { const a = au.current; if (cur) a.paused ? a.play() : a.pause(); };
  const seek = e => { au.current.currentTime = +e.target.value; };
  const go = t => setV({ t });
  const admin = d.me?.role === 'admin';

  const tracks = list => list.map((t, i) => (
    <div key={t.id} className={'row' + (t.blocked ? ' off' : '') + (cur?.id === t.id ? ' on' : '')} onClick={() => play(t, list)}>
      <span className="n">{i + 1}</span><Cov id={coverOf(t)} gray={t.blocked} />
      <div className="g"><b>{t.title}</b><small>{A(t.artist_id)?.name}</small></div>
      <small>{t.blocked ? <Ic n="block" s={16} /> : fmt(t.duration)}</small>
    </div>));
  const albums = list => <div className="grid">{list.map(a => (
    <div key={a.id} className="card" onClick={() => setV({ t: 'album', id: a.id })}>
      <Cov id={a.cover_id} r={6} /><b>{a.title}</b><small>{A(a.artist_id)?.name} · {a.release_date?.slice(0, 4)}</small>
    </div>))}</div>;
  const artists = list => <div className="grid">{list.map(a => <div key={a.id} className="card" onClick={() => setV({ t: 'artist', id: a.id })}><Cov id={a.image_id} r={100} /><b>{a.name}</b></div>)}</div>;

  const ql = q.toLowerCase();
  let main;
  if (v.t === 'me') main = d.me
    ? <div className="box"><h2>{d.me.name}</h2><small>{admin ? 'Администратор' : 'Слушатель'}</small>
      <p style={{ marginTop: 12 }}><button className="sec" onClick={async () => { await api('/api/auth', J({ action: 'logout' })); go('home'); load(); }}>Выйти</button></p></div>
    : <Login load={load} done={() => go('home')} />;
  else if (v.t === 'admin' && admin) main = <Admin d={d} load={load} A={A} coverOf={coverOf} />;
  else if (v.t === 'album') {
    const a = B(v.id);
    main = a && <><div className="hero"><Cov id={a.cover_id} s={200} r={8} /><div><small>АЛЬБОМ</small><h1>{a.title}</h1>
      <p><a style={{ cursor: 'pointer' }} onClick={() => setV({ t: 'artist', id: a.artist_id })}><b>{A(a.artist_id)?.name}</b></a> · {a.genre} · {a.release_date}</p><small>Лейбл: {a.label}</small></div></div>{tracks(d.tracks.filter(t => t.album_id === v.id))}</>;
  } else if (v.t === 'artist') {
    const a = A(v.id);
    main = a && <><div className="hero"><Cov id={a.image_id} s={200} r={100} /><h1>{a.name}</h1></div>
      <h2>Релизы</h2>{albums(d.albums.filter(x => x.artist_id === v.id))}<h2>Треки</h2>{tracks(d.tracks.filter(t => t.artist_id === v.id))}</>;
  } else if (v.t === 'search') {
    main = <><input autoFocus placeholder="Что ищем?" value={q} onChange={e => setQ(e.target.value)} />
      {ql && <><h2>Треки</h2>{tracks(d.tracks.filter(t => t.title.toLowerCase().includes(ql)))}
        <h2>Альбомы</h2>{albums(d.albums.filter(a => a.title.toLowerCase().includes(ql)))}
        <h2>Артисты</h2>{artists(d.artists.filter(a => a.name.toLowerCase().includes(ql)))}</>}</>;
  } else main = <><h2>Новые релизы</h2>{albums(d.albums)}<h2>Артисты</h2>{artists(d.artists)}<h2>Все треки</h2>{tracks(d.tracks)}</>;

  const items = [['home', 'home', 'Главная'], ['search', 'search', 'Поиск'], ...(admin ? [['admin', 'admin', 'Админка']] : []), ['me', 'user', d.me ? 'Профиль' : 'Войти']];
  const pct = cur ? (pos / (cur.duration || 1)) * 100 : 0;
  const ctrl = (big) => <div className="ctl"><button className="ib sec" onClick={() => step(-1)} aria-label="Назад"><Ic n="prev" s={big ? 28 : 22} /></button>
    <button className={'ib play'} onClick={toggle} aria-label="Играть"><Ic n={playing ? 'pause' : 'play'} s={big ? 30 : 22} /></button>
    <button className="ib sec" onClick={() => step(1)} aria-label="Вперёд"><Ic n="next" s={big ? 28 : 22} /></button></div>;

  return <>
    {toast && <div className="toast" onClick={() => setToast('')}><Ic n="block" />{toast}</div>}
    <div className="app">
      <aside className="side"><div className="logo"><Ic n="logo" s={32} />tscloud</div>
        {items.map(([t, ic, l]) => <div key={t} className={'nav' + (v.t === t ? ' on' : '')} onClick={() => go(t)}><Ic n={ic} />{l}</div>)}
      </aside>
      <main className="main">{main}</main>
    </div>
    <nav className="tabs">{items.map(([t, ic, l]) => <div key={t} className={v.t === t ? 'on' : ''} onClick={() => go(t)}><Ic n={ic} />{l}</div>)}</nav>
    <div className="player" onContextMenu={e => e.preventDefault()}>
      <audio ref={au} controlsList="nodownload" onTimeUpdate={e => setPos(e.target.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => step(1)} />
      <div className="bar"><i style={{ width: pct + '%' }} /></div>
      <div className="info" onClick={() => cur && setFull(true)}>{cur && <><Cov id={coverOf(cur)} s={52} /><div className="g"><b>{cur.title}</b><small>{A(cur.artist_id)?.name}</small></div></>}</div>
      <div className="mid">{ctrl(false)}<div className="seek"><small>{fmt(pos)}</small><input type="range" min="0" max={cur?.duration || 1} step="1" value={pos} onChange={seek} /><small>{fmt(cur?.duration || 0)}</small></div></div>
      <div className="mini"><button className="ib" onClick={toggle} aria-label="Играть"><Ic n={playing ? 'pause' : 'play'} /></button><button className="ib sec" onClick={() => step(1)} aria-label="Вперёд"><Ic n="next" /></button></div>
    </div>
    {full && cur && <div className="sheet">
      <div><button className="ib sec" onClick={() => setFull(false)} aria-label="Свернуть"><Ic n="down" s={28} /></button></div>
      <div className="big"><Cov id={coverOf(cur)} s="100%" r={10} /></div>
      <div><h2>{cur.title}</h2><small>{A(cur.artist_id)?.name}</small></div>
      <div className="seek" style={{ maxWidth: 'none' }}><small>{fmt(pos)}</small><input type="range" min="0" max={cur.duration || 1} step="1" value={pos} onChange={seek} /><small>{fmt(cur.duration || 0)}</small></div>
      {ctrl(true)}
    </div>}
  </>;
}
