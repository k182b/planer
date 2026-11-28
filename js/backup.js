// Zapis kopii zapasowej do pliku — wspólne dla ustawień i przypominajki w widoku dnia.

import * as data from './data.js';
import { h, toast } from './ui.js';
import { todayKey } from './dates.js';

export async function exportToFile() {
  const backup = await data.exportAll();
  const name = `planer-koszyki-${todayKey()}.json`;
  const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' });

  // Na telefonie: arkusz „Udostępnij” (np. „Zachowaj w Plikach”). Na komputerze: zwykłe pobranie.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Kopia Planera z koszykami' });
      toast('Kopia gotowa');
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return; // użytkownik zamknął arkusz
    }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  toast(`Zapisano plik ${name}`);
}
