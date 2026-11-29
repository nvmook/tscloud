'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
const CH = 512 * 1024;
const BLOCK_MSG = 'Трек был заблокирован по требованиям Роскомнадзора, поэтому его нельзя скачать и прослушать)';
const api = (u, o) => fetch(u, o).then(r => r.json());
const post = async (u, b) => {
  const blob = b instanceof Blob;
  const r = await (await fetch(u, { method: 'POST', headers: blob ? {} : { 'Content-Type': 'application/json' }, body: blob ? b : JSON.stringify(b) })).json();
  if (r.error) throw new Error(r.error);
  return r;
};
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const shrink = f => new Promise(r => { const i = new Image(); i.onload = () => { const s = Math.min(1, 600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * s; c.height = i.height * s; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); c.toBlob(r, 'image/jpeg', .85); }; i.src = URL.createObjectURL(f); });
const dur = f => new Promise(r => { const a = new Audio(URL.createObjectURL(f)); a.onloadedmetadata = () => r(Math.round(a.duration) || 0); a.onerror = () => r(0); });
const upImg = async f => f ? (await post('/api/admin/image', await shrink(f))).id : null;
const Cov = ({ id, s = 48, r = 4, gray }) => <div className={'cov' + (gray ? ' gray' : '')} style={{ width: s, height: s, borderRadius: r, backgroundImage: id ? `url(/api/image/${id})` : undefined }}>{!id && '♪'}</div>;

export default function App() {
  const [d, setD] = useState({ artists: [], albums: [], tracks: [], me: null });
  const [v, setV] = useState({ t: 'home' });
  const [q, setQ] = useState('');
  const [queue, setQueue] = useState([]);
  const [cur, setCur] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [toast, setToast] = useState('');
  const au = useRef();
  const load = useCallback(() => api('/api/library').then(setD), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (cur && au.current) { au.current.src = `/api/stream/${cur.id}`; au.current.play().catch(() => {}); } }, [cur]);
  const A = id => d.artists.find(x => x.id === id), B = id => d.albums.find(x => x.id === id);
  const coverOf = t => B(t.album_id)?.cover_id;
  const play = (t, list) => { if (t.blocked) return setToast(BLOCK_MSG); setQueue(list.filter(x => !x.blocked)); setCur(t); };
  const step = n => { const t = queue[queue.findIndex(x => x.id === cur?.id) + n]; if (t) setCur(t); };
  const toggle = () => { const a = au.current; if (!cur) return; a.paused ? a.play() : a.pause(); };
  const admin = d.me?.role === 'admin';

  const Tracks = ({ list }) => list.map((t, i) => (
    <div key={t.id} className={'row' + (t.blocked ? ' off' : '') + (cur?.id === t.id ? ' on' : '')} onClick={() => play(t, list)}>
      <span className="n">{i + 1}</span><Cov id={coverOf(t)} gray={t.blocked} />
      <div className="g"><b>{t.title}</b><br /><small>{A(t.artist_id)?.name}</small></div>
      <small>{t.blocked ? '🚫' : fmt(t.duration)}</small>
    </div>));
  const Albums = ({ list }) => <div className="grid">{list.map(a => (
    <div key={a.id} className="card" onClick={() => setV({ t: 'album', id: a.id })}>
      <Cov id={a.cover_id} r={6} /><b>{a.title}</b><small>{A(a.artist_id)?.name} · {a.release_date?.slice(0, 4)}</small>
    </div>))}</div>;

  function Login() {
    const [f, setF] = useState({ username: '', password: '' }), [err, setErr] = useState('');
    const go = async action => { const r = await api('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...f }) }); if (r.error) return setErr(r.error); await load(); setV({ t: 'home' }); };
    return <div className="box"><h2>Вход</h2>
      <input placeholder="Ник" value={f.username} onChange={e => setF({ ...f, username: e.target.value })} />
      <input type="password" placeholder="Пароль" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
      {err && <p style={{ color: '#e74c3c' }}>{err}</p>}
      <p style={{ display: 'flex', gap: 8, marginTop: 8 }}><button onClick={() => go('login')}>Войти</button><button className="sec" onClick={() => go('register')}>Регистрация</button></p></div>;
  }

  function Admin() {
    const [msg, setMsg] = useState('');
    const [af, setAf] = useState({ name: '', file: null });
    const [rf, setRf] = useState({ title: '', artist_id: '', genre: '', release_date: '', label: '', cover: null, files: [] });
    const run = async fn => { try { await fn(); await load(); } catch (e) { setMsg('Ошибка: ' + e.message); } };
    const addArtist = () => run(async () => {
      setMsg('Создаю артиста…');
      await post('/api/admin/artist', { name: af.name, image_id: await upImg(af.file) });
      setAf({ name: '', file: null }); setMsg('Артист создан ✓');
    });
    const addRelease = () => run(async () => {
      const artist_id = +rf.artist_id;
      if (!artist_id || !rf.title || !rf.files.length) throw new Error('Выбери артиста, название и файлы');
      setMsg('Загружаю обложку…');
      const { id: album_id } = await post('/api/admin/album', { title: rf.title, artist_id, genre: rf.genre, release_date: rf.release_date, label: rf.label, cover_id: await upImg(rf.cover) });
      for (const [n, f] of [...rf.files].entries()) {
        const { id } = await post('/api/admin/track', { title: f.name.replace(/\.[^.]+$/, ''), album_id, artist_id, duration: await dur(f), size: f.size, mime: f.type || 'audio/mpeg' });
        for (let i = 0; i * CH < f.size; i++) { setMsg(`Трек ${n + 1}/${rf.files.length}: ${Math.min(100, Math.round(((i + 1) * CH / f.size) * 100))}%`); await post(`/api/admin/chunk?track=${id}&i=${i}`, f.slice(i * CH, (i + 1) * CH)); }
      }
      setRf({ title: '', artist_id: '', genre: '', release_date: '', label: '', cover: null, files: [] }); setMsg('Релиз загружен ✓');
    });
    return <div><h1>Админ-панель</h1>{msg && <p style={{ color: '#1db954', margin: '8px 0' }}>{msg}</p>}
      <div className="box"><h2>1. Новый артист</h2>
        <input placeholder="Имя артиста" value={af.name} onChange={e => setAf({ ...af, name: e.target.value })} />
        <small>Аватарка</small><input type="file" accept="image/*" onChange={e => setAf({ ...af, file: e.target.files[0] })} />
        <button onClick={addArtist}>Создать</button></div>
      <div className="box"><h2>2. Новый релиз</h2>
        <select value={rf.artist_id} onChange={e => setRf({ ...rf, artist_id: e.target.value })}><option value="">Артист…</option>{d.artists.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <input placeholder="Название альбома/сингла" value={rf.title} onChange={e => setRf({ ...rf, title: e.target.value })} />
        <input placeholder="Жанр" value={rf.genre} onChange={e => setRf({ ...rf, genre: e.target.value })} />
        <input type="date" value={rf.release_date} onChange={e => setRf({ ...rf, release_date: e.target.value })} />
        <input placeholder="Лейбл" value={rf.label} onChange={e => setRf({ ...rf, label: e.target.value })} />
        <small>Обложка</small><input type="file" accept="image/*" onChange={e => setRf({ ...rf, cover: e.target.files[0] })} />
        <small>Треки (mp3/m4a/ogg)</small><input type="file" accept="audio/*" multiple onChange={e => setRf({ ...rf, files: e.target.files })} />
        <button onClick={addRelease}>Загрузить</button></div>
      <h2>Модерация треков</h2>
      {d.tracks.map(t => <div key={t.id} className={'row' + (t.blocked ? ' off' : '')} style={{ cursor: 'default' }}>
        <Cov id={coverOf(t)} gray={t.blocked} /><div className="g"><b>{t.title}</b><br /><small>{A(t.artist_id)?.name}</small></div>
        <button className={t.blocked ? '' : 'red'} onClick={() => run(() => post('/api/admin/block', { id: t.id, blocked: !t.blocked }))}>{t.blocked ? 'Разблокировать' : 'Заблокировать'}</button>
        <button className="sec" onClick={() => confirm('Удалить трек?') && run(() => post('/api/admin/delete', { id: t.id }))}>✕</button></div>)}
    </div>;
  }

  const ql = q.toLowerCase();
  let main;
  if (v.t === 'login') main = <Login />;
  else if (v.t === 'admin' && admin) main = <Admin />;
  else if (v.t === 'album') {
    const a = B(v.id), list = d.tracks.filter(t => t.album_id === v.id);
    main = a && <><div className="hero"><Cov id={a.cover_id} s={200} r={8} /><div><small>АЛЬБОМ</small><h1>{a.title}</h1>
      <p><a style={{ cursor: 'pointer' }} onClick={() => setV({ t: 'artist', id: a.artist_id })}><b>{A(a.artist_id)?.name}</b></a> · {a.genre} · {a.release_date}</p><small>℗ {a.label}</small></div></div><Tracks list={list} /></>;
  } else if (v.t === 'artist') {
    const a = A(v.id);
    main = a && <><div className="hero"><Cov id={a.image_id} s={200} r={100} /><h1>{a.name}</h1></div>
      <h2>Релизы</h2><Albums list={d.albums.filter(x => x.artist_id === v.id)} /><h2>Треки</h2><Tracks list={d.tracks.filter(t => t.artist_id === v.id)} /></>;
  } else if (v.t === 'search') {
    main = <><input autoFocus placeholder="Что ищем?" value={q} onChange={e => setQ(e.target.value)} />
      {ql && <><h2>Треки</h2><Tracks list={d.tracks.filter(t => t.title.toLowerCase().includes(ql))} />
        <h2>Альбомы</h2><Albums list={d.albums.filter(a => a.title.toLowerCase().includes(ql))} />
        <h2>Артисты</h2><div className="grid">{d.artists.filter(a => a.name.toLowerCase().includes(ql)).map(a => <div key={a.id} className="card" onClick={() => setV({ t: 'artist', id: a.id })}><Cov id={a.image_id} r={100} /><b>{a.name}</b></div>)}</div></>}</>;
  } else main = <><h2>Новые релизы</h2><Albums list={d.albums} />
    <h2>Артисты</h2><div className="grid">{d.artists.map(a => <div key={a.id} className="card" onClick={() => setV({ t: 'artist', id: a.id })}><Cov id={a.image_id} r={100} /><b>{a.name}</b></div>)}</div>
    <h2>Все треки</h2><Tracks list={d.tracks} /></>;

  return <>
    {toast && <div className="toast" onClick={() => setToast('')}>{toast}</div>}
    <div className="app">
      <aside className="side"><div className="logo">☁ tscloud</div>
        <div className={'nav' + (v.t === 'home' ? ' on' : '')} onClick={() => setV({ t: 'home' })}>Главная</div>
        <div className={'nav' + (v.t === 'search' ? ' on' : '')} onClick={() => setV({ t: 'search' })}>Поиск</div>
        {admin && <div className={'nav' + (v.t === 'admin' ? ' on' : '')} onClick={() => setV({ t: 'admin' })}>⚙ Админка</div>}
        <div style={{ flex: 1 }} />
        {d.me ? <div className="nav" onClick={async () => { await api('/api/auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'logout' }) }); setV({ t: 'home' }); load(); }}>Выйти ({d.me.name})</div>
          : <div className="nav" onClick={() => setV({ t: 'login' })}>Войти</div>}
      </aside>
      <main className="main">{main}</main>
    </div>
    <div className="player" onContextMenu={e => e.preventDefault()}>
      <audio ref={au} controlsList="nodownload" onTimeUpdate={e => setPos(e.target.currentTime)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => step(1)} />
      <div className="info">{cur && <><Cov id={coverOf(cur)} s={56} /><div className="g"><b>{cur.title}</b><br /><small>{A(cur.artist_id)?.name}</small></div></>}</div>
      <div className="mid"><div className="ctl"><button className="sec" onClick={() => step(-1)}>⏮</button><button onClick={toggle}>{playing ? '⏸' : '▶'}</button><button className="sec" onClick={() => step(1)}>⏭</button></div>
        <div className="seek"><small>{fmt(pos)}</small><input type="range" min="0" max={cur?.duration || 1} step="1" value={pos} onChange={e => { au.current.currentTime = +e.target.value; }} /><small>{fmt(cur?.duration || 0)}</small></div></div>
    </div>
  </>;
}
