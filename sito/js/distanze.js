  // where: distances
  if ($('dl')) {
    $('dl').innerHTML = [
      ['Mare', 'Spiagge di Pedaso e Marina di Altidona', '5 min'],
      ['Autostrada A14', 'Casello di Pedaso', '9 km · 12 min'],
      ['Pedaso', 'Centro e stazione ferroviaria', '9 km · 11 min'],
      ['Fermo', 'Centro storico', '11 km · 15 min'],
      ['Porto San Giorgio', 'Porto e lungomare', '13 km · 16 min'],
      ['Aeroporto', 'Ancona Falconara', '90 km · 1 h']
    ].map(([a, b, c]) => `<div><span>${a}<small>${b}</small></span><b>${c}</b></div>`).join('');
  }

