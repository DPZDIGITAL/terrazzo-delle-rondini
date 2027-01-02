  // home: services
  if ($('ag')) {
    const ic = {
      park: '<rect x="6" y="4" width="36" height="40" rx="7"/><path d="M19 34V14h7a6 6 0 0 1 0 12h-7"/>',
      terr: '<circle cx="35" cy="12" r="5"/><path d="M4 26h40M8 26v14M16 26v14M24 26v14M32 26v14M40 26v14"/>',
      beach: '<path d="M6 24a18 12 0 0 1 36 0z"/><path d="M24 24v18M4 42h40"/>',
      bath: '<path d="M6 24h36v6a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8z"/><path d="M11 24V11a4 4 0 0 1 8 0"/>',
      kit: '<path d="M10 22h28v4a12 12 0 0 1-12 12h-4a12 12 0 0 1-12-12z"/><path d="M38 24h4M18 10c0 3 3 3 3 6M26 10c0 3 3 3 3 6"/>',
      sofa: '<rect x="6" y="20" width="36" height="14" rx="4"/><path d="M10 20v-6a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4v6M10 34v4M38 34v4"/>',
      wifi: '<path d="M6 19a26 26 0 0 1 36 0M12 26a17 17 0 0 1 24 0M18 33a8 8 0 0 1 12 0"/><circle cx="24" cy="39" r="1.5"/>',
      snow: '<path d="M24 4v40M7 14l34 20M41 14L7 34"/>',
      sun: '<path d="M8 36l10-20h12l10 20M14 36v6M34 36v6"/><circle cx="36" cy="10" r="4"/>',
      wash: '<rect x="8" y="4" width="32" height="40" rx="4"/><circle cx="24" cy="27" r="9"/><path d="M8 12h32M14 8h4"/>',
      grill: '<path d="M10 18h28a14 14 0 0 1-28 0zM17 32l-4 12M31 32l4 12M24 32v12M18 6c-2 3 2 5 0 8M26 6c-2 3 2 5 0 8M34 6c-2 3 2 5 0 8"/>',
      ev: '<rect x="10" y="6" width="20" height="36" rx="3"/><path d="M22 14l-5 9h6l-5 9M30 18h4a4 4 0 0 1 4 4v12a3 3 0 0 0 6 0V16l-4-4"/>',
      paw: '<circle cx="14" cy="18" r="4"/><circle cx="24" cy="12" r="4"/><circle cx="34" cy="18" r="4"/><path d="M14 36c0-8 5-12 10-12s10 4 10 12c0 4-5 4-10 2-5 2-10 2-10-2z"/>'
    };
    const svg = k => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[k]}</svg>`;
    $('ag').innerHTML = [
      ['terr', 'Terrazzo panoramico con sdraio'], ['park', 'Parcheggio privato'], ['bath', 'Due bagni'], ['kit', 'Sala cucina attrezzata'],
      ['sofa', 'Salottino con divano'], ['snow', 'Aria condizionata calda e fredda'], ['wifi', 'Wi-Fi gratuito'], ['paw', 'Animali ammessi'], ['wash', 'Lavatrice su richiesta'], ['beach', 'Mare a 5 minuti'], ['grill', 'Giardino recintato e barbecue'], ['ev', 'Colonnina per auto elettrica']
    ].map(([k, t]) => `<div>${svg(k)}${t}</div>`).join('');
  }

