import { useState, useRef, useCallback } from 'react';
import api from '../../utils/api';
import toast from 'react-hot-toast';

function MediaFormatHint() {
  return (
    <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', background: 'var(--earth-50)', border: '1px solid var(--border)', borderRadius: 'var(--radius)', fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.6 }}>
      <p style={{ fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>📎 Требования к файлам</p>
      <p><strong>Фотографии:</strong> JPG, PNG, HEIF/HEIC · до <strong>5 МБ</strong> каждая · максимум <strong>10 штук</strong></p>
      <p><strong>Видео:</strong> MP4, MOV, AVI, WebM, MKV · до <strong>50 МБ</strong> · одно видео на объявление</p>
      <p style={{ marginTop: '0.25rem', color: 'var(--earth-400)', fontSize: '0.75rem' }}>Рекомендуем снимать видео в MP4 — оно лучше всего воспроизводится в браузере.</p>
    </div>
  );
}

function VideoSection({ listingId, initialVideo }) {
  const [video, setVideo]       = useState(initialVideo || null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dropActive, setDropActive] = useState(false);
  const fileRef = useRef(null);
  const VIDEO_MAX_MB = 50;
  const VIDEO_EXTS = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.mpeg', '.mpg'];

  const doUpload = useCallback(async (file) => {
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (!VIDEO_EXTS.includes(ext)) { toast.error('Формат не поддерживается. Используйте MP4, MOV, AVI, WebM или MKV'); return; }
    if (file.size > VIDEO_MAX_MB * 1024 * 1024) { toast.error(`Видео слишком большое: ${(file.size/1024/1024).toFixed(1)} МБ. Максимум ${VIDEO_MAX_MB} МБ`); return; }
    setUploading(true); setProgress(0);
    const formData = new FormData();
    formData.append('video', file);
    try {
      const { data } = await api.post(`/listings/${listingId}/video`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000,
        onUploadProgress: (e) => { if (e.total) setProgress(Math.round((e.loaded / e.total) * 100)); }
      });
      setVideo(data); setProgress(100); toast.success('Видео загружено');
    } catch (err) { toast.error(err.response?.data?.error || 'Ошибка загрузки видео'); }
    finally { setUploading(false); setProgress(0); if (fileRef.current) fileRef.current.value = ''; }
  }, [listingId]);

  const handleInput = (e) => { const f = e.target.files?.[0]; if (f) doUpload(f); };
  const handleDrop = (e) => { e.preventDefault(); setDropActive(false); const f = e.dataTransfer.files?.[0]; if (f) doUpload(f); };
  const handleDelete = async () => {
    try { await api.delete(`/listings/${listingId}/video`); setVideo(null); toast.success('Видео удалено'); }
    catch { toast.error('Ошибка удаления видео'); }
  };

  const videoInput = (
    <input ref={fileRef} type="file" accept="video/mp4,video/quicktime,video/x-msvideo,video/webm,.mp4,.mov,.avi,.webm,.mkv" hidden onChange={handleInput} disabled={uploading} />
  );

  return (
    <div style={{ marginTop: '1.5rem' }}>
      <h4 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--earth-700)', marginBottom: '0.75rem' }}>
        🎬 Видео <span style={{ fontWeight: 400, color: 'var(--text-muted)', fontSize: '0.8rem' }}>(необязательно)</span>
      </h4>
      {videoInput}
      {video && (
        <div style={{ marginBottom: '0.75rem' }}>
          <video src={video.url} controls style={{ width: '100%', maxHeight: '340px', borderRadius: 'var(--radius)', background: '#000', display: 'block' }}>Ваш браузер не поддерживает плеер.</video>
          <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>📁 {video.filename || video.url?.split('/').pop()}</span>
            <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary btn-sm">🔄 Заменить</button>
            <button type="button" onClick={handleDelete} className="btn btn-danger btn-sm" style={{ marginLeft: 'auto' }}>🗑 Удалить</button>
          </div>
        </div>
      )}
      {!video && (
        <div onDrop={handleDrop} onDragOver={(e) => { e.preventDefault(); setDropActive(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDropActive(false); }} onClick={() => !uploading && fileRef.current?.click()}
          style={{ border: `2px dashed ${dropActive ? 'var(--green-500)' : 'var(--border)'}`, borderRadius: 'var(--radius-lg)', padding: '1.25rem', textAlign: 'center', cursor: uploading ? 'default' : 'pointer', background: dropActive ? 'var(--green-50)' : 'white', transition: 'all 0.15s' }}>
          {uploading ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.75rem' }}>
                <div className="spinner" style={{ width: '20px', height: '20px' }} />
                <span style={{ color: 'var(--text-muted)' }}>Загрузка... {progress}%</span>
              </div>
              <div style={{ height: '6px', background: 'var(--border)', borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ height: '100%', background: 'var(--green-500)', width: `${progress}%`, transition: 'width 0.3s ease' }} />
              </div>
            </div>
          ) : (
            <>
              <div style={{ fontSize: '1.75rem', marginBottom: '0.4rem' }}>{dropActive ? '📂' : '🎬'}</div>
              <div style={{ fontWeight: 600, marginBottom: '0.2rem' }}>{dropActive ? 'Отпустите для загрузки' : 'Добавить видео'}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Перетащите файл или нажмите · MP4, MOV, AVI, WebM, MKV · до 50 МБ</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function ImageUploader({ listingId, initialImages = [], initialVideo = null, onChange }) {
  const [images, setImages]           = useState(initialImages);
  const [uploading, setUploading]     = useState(false);
  const [dropZoneActive, setDropZoneActive] = useState(false);
  const [draggedIdx, setDraggedIdx]   = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const fileInputRef = useRef(null);
  const MAX_IMAGES = 10;
  const remaining = MAX_IMAGES - images.length;

  const uploadFiles = useCallback(async (files) => {
    if (!files.length) return;
    const allowed = ['image/jpeg','image/jpg','image/png','image/webp','image/heic','image/heif','image/heic-sequence','image/heif-sequence'];
    const invalid = files.filter(f => { const ext = f.name.split('.').pop().toLowerCase(); return !allowed.includes(f.type) && !['jpg','jpeg','png','webp','heic','heif'].includes(ext); });
    if (invalid.length) { toast.error(`Недопустимый формат: ${invalid.map(f => f.name).join(', ')}`); return; }
    const tooBig = files.filter(f => f.size > 5 * 1024 * 1024);
    if (tooBig.length) { toast.error(`Файл слишком большой (макс 5 МБ): ${tooBig.map(f => f.name).join(', ')}`); return; }
    if (images.length + files.length > MAX_IMAGES) { toast.error(`Можно загрузить ещё ${remaining} фото`); return; }
    const previews = files.map(f => ({ id: `preview-${Date.now()}-${Math.random()}`, url: URL.createObjectURL(f), is_main: false, uploading: true }));
    setImages(prev => [...prev, ...previews]);
    setUploading(true);
    try {
      const formData = new FormData();
      files.forEach(f => formData.append('images', f));
      const { data: uploaded } = await api.post(`/listings/${listingId}/images`, formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setImages(prev => { const without = prev.filter(img => !img.uploading); const updated = [...without, ...uploaded]; onChange?.(updated); return updated; });
      toast.success(`${uploaded.length} фото загружено`);
    } catch (err) { setImages(prev => prev.filter(img => !img.uploading)); toast.error(err.response?.data?.error || 'Ошибка загрузки'); }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  }, [listingId, images.length, remaining, onChange]);

  const handleFileInput = (e) => uploadFiles(Array.from(e.target.files));
  const handleDrop = (e) => { e.preventDefault(); setDropZoneActive(false); uploadFiles(Array.from(e.dataTransfer.files)); };

  const handleDelete = async (imgId, e) => {
    e.stopPropagation();
    try {
      await api.delete(`/listings/images/${imgId}`);
      setImages(prev => { const updated = prev.filter(img => img.id !== imgId).map((img,i) => ({ ...img, is_main: i===0, sort_order: i })); onChange?.(updated); return updated; });
      toast.success('Фото удалено');
    } catch { toast.error('Ошибка удаления'); }
  };

  const handleCardDragStart = (e, idx) => { setDraggedIdx(idx); e.dataTransfer.effectAllowed = 'move'; setTimeout(() => e.target.closest('[data-img-card]')?.style?.setProperty('opacity','0.4'),0); };
  const handleCardDragEnd   = (e) => { e.target.closest('[data-img-card]')?.style?.setProperty('opacity','1'); setDraggedIdx(null); setDragOverIdx(null); };
  const handleCardDragEnter = (e, idx) => { e.preventDefault(); if (draggedIdx===null||draggedIdx===idx) return; setDragOverIdx(idx); };
  const handleCardDrop = async (e, dropIdx) => {
    e.preventDefault(); e.stopPropagation();
    if (draggedIdx===null||draggedIdx===dropIdx) { setDraggedIdx(null); setDragOverIdx(null); return; }
    const reordered = [...images]; const [moved] = reordered.splice(draggedIdx, 1); reordered.splice(dropIdx, 0, moved);
    const withMain = reordered.map((img,i) => ({ ...img, is_main: i===0, sort_order: i }));
    setImages(withMain); setDraggedIdx(null); setDragOverIdx(null); onChange?.(withMain);
    const realIds = withMain.filter(img => !img.uploading).map(img => img.id);
    if (realIds.length > 0) { try { await api.put(`/listings/${listingId}/images/reorder`, { orderedIds: realIds }); } catch { toast.error('Не удалось сохранить порядок'); } }
  };

  return (
    <div>
      {remaining > 0 && (
        <div onDrop={handleDrop} onDragOver={(e) => { e.preventDefault(); setDropZoneActive(true); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDropZoneActive(false); }} onClick={() => fileInputRef.current?.click()}
          style={{ border: `2px dashed ${dropZoneActive ? 'var(--green-500)' : 'var(--border)'}`, borderRadius: 'var(--radius-lg)', padding: '1.5rem', textAlign: 'center', cursor: 'pointer', background: dropZoneActive ? 'var(--green-50)' : 'var(--earth-50)', transition: 'all 0.15s', marginBottom: images.length > 0 ? '1rem' : 0, userSelect: 'none' }}>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp,image/heic,image/heif,.heic,.heif,.jpg,.jpeg,.png,.webp" multiple hidden onChange={handleFileInput} disabled={uploading} />
          {uploading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              <div className="spinner" style={{ width: '20px', height: '20px' }} />
              <span style={{ color: 'var(--text-muted)' }}>Загрузка...</span>
            </div>
          ) : (
            <>
              <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{dropZoneActive ? '📂' : '📷'}</div>
              <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{dropZoneActive ? 'Отпустите для загрузки' : 'Добавить фотографии'}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Перетащите файлы сюда или нажмите для выбора</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>JPG, PNG, HEIF/HEIC · до 5 МБ каждый · ещё можно {remaining} из {MAX_IMAGES}</div>
            </>
          )}
        </div>
      )}

      {images.length > 0 && (
        <>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>🖱️ Перетащите карточки чтобы изменить порядок · Первое фото — главное на обложке</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '0.75rem' }}>
            {images.map((img, idx) => (
              <div key={img.id} data-img-card draggable={!img.uploading}
                onDragStart={(e) => handleCardDragStart(e, idx)} onDragEnd={handleCardDragEnd}
                onDragEnter={(e) => handleCardDragEnter(e, idx)} onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onDrop={(e) => handleCardDrop(e, idx)}
                style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', border: dragOverIdx===idx ? '2px dashed var(--green-500)' : img.is_main ? '2px solid var(--green-400)' : '2px solid var(--border)', aspectRatio: '4/3', cursor: img.uploading ? 'wait' : 'grab', background: 'var(--earth-100)', transition: 'border-color 0.15s, transform 0.1s', transform: dragOverIdx===idx ? 'scale(1.03)' : 'scale(1)' }}>
                <img src={img.url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />
                {img.uploading && <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div className="spinner" style={{ width: '24px', height: '24px', borderColor: 'rgba(255,255,255,0.3)', borderTopColor: 'white' }} /></div>}
                {img.is_main && !img.uploading && <div style={{ position: 'absolute', top: '5px', left: '5px', background: 'var(--green-500)', color: 'white', fontSize: '0.65rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>Главное</div>}
                {!img.is_main && !img.uploading && <div style={{ position: 'absolute', top: '5px', left: '5px', background: 'rgba(0,0,0,0.45)', color: 'white', fontSize: '0.65rem', fontWeight: 700, padding: '2px 6px', borderRadius: '4px' }}>{idx + 1}</div>}
                {!img.uploading && <button type="button" onClick={(e) => handleDelete(img.id, e)} style={{ position: 'absolute', top: '5px', right: '5px', background: 'rgba(0,0,0,0.55)', color: 'white', border: 'none', borderRadius: '50%', width: '22px', height: '22px', cursor: 'pointer', fontSize: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onMouseEnter={e => e.currentTarget.style.background='rgba(200,0,0,0.8)'} onMouseLeave={e => e.currentTarget.style.background='rgba(0,0,0,0.55)'} title="Удалить фото">✕</button>}
                {!img.uploading && <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, background: 'linear-gradient(transparent, rgba(0,0,0,0.4))', padding: '4px 6px 3px', textAlign: 'center', fontSize: '10px', color: 'rgba(255,255,255,0.7)', pointerEvents: 'none' }}>⠿ тащи</div>}
              </div>
            ))}
            {images.length >= MAX_IMAGES && <div style={{ border: '2px dashed var(--earth-300)', borderRadius: '8px', aspectRatio: '4/3', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '0.25rem', color: 'var(--text-muted)', fontSize: '0.75rem', textAlign: 'center', padding: '0.5rem' }}><span style={{ fontSize: '1.25rem' }}>🔒</span><span>Лимит 10 фото</span></div>}
          </div>
        </>
      )}

      <VideoSection listingId={listingId} initialVideo={initialVideo} />
      <MediaFormatHint />
    </div>
  );
}
