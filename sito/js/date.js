  // dates: no past days, departure after arrival
  const pad = n => String(n).padStart(2, '0'), d = new Date();
  const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const pair = (a, b) => {
    if (!$(a)) return;
    $(a).min = today; $(b).min = today;
    $(a).addEventListener('change', () => { $(b).min = $(a).value || today; if ($(b).value && $(b).value <= $(a).value) $(b).value = ''; });
  };
  pair('arr', 'par'); pair('b-arr', 'b-par');

