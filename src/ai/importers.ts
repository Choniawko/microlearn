import { newId } from '@/domain/id';
import type { SourceDocument } from '@/domain/schemas';

export function documentFromText(title: string, text: string): SourceDocument {
  // Znak nowej strony (\f) dzieli dokument, jeśli eksport go zawiera.
  const pages = text.split('\f').map((t, i) => ({ n: i + 1, text: t.trim() })).filter((p) => p.text);
  if (pages.length === 0) throw new Error('Materiał nie zawiera tekstu.');
  return { id: newId(), title: title.trim() || 'Notatka', addedAt: Date.now(), pages };
}

export async function documentFromFile(file: File): Promise<SourceDocument> {
  const title = file.name.replace(/\.[^.]+$/, '');
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) return documentFromText(title, await file.text());

  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await task.promise;
  const pages: SourceDocument['pages'] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    let text = '';
    for (const item of content.items) if ('str' in item) text += item.str + (item.hasEOL ? '\n' : '');
    if (text.trim()) pages.push({ n, text: text.replace(/-\n(?=[a-ząćęłńóśźż])/g, '') });
  }
  await task.destroy();
  if (pages.length === 0) throw new Error('PDF nie zawiera warstwy tekstowej. Skan trzeba najpierw rozpoznać (OCR).');
  return { id: newId(), title, addedAt: Date.now(), pages };
}
