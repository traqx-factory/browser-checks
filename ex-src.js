import { loadFromBlob, exportToCanvas } from '@excalidraw/excalidraw';
window.openIt = async text => {
  const s = await loadFromBlob(new Blob([text], { type: 'application/json' }), null, null);
  const want = JSON.parse(text), live = s.elements.filter(e => !e.isDeleted);
  const c = await exportToCanvas({ elements: live, appState: { ...s.appState, exportBackground: true, viewBackgroundColor: '#ffffff' }, files: s.files });
  return { asked: want.elements.length, got: live.length, texts: live.filter(e => e.type === 'text').map(e => e.text), images: live.filter(e => e.type === 'image').length, files: Object.keys(s.files).length, png: c.toDataURL() };
};
