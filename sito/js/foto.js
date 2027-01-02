
/* Foto: ingrandimento */
(function(){
  var links=[].slice.call(document.querySelectorAll('a.foto'));
  if(!links.length) return;
  var lb=document.createElement('div'); lb.className='lb'; lb.hidden=true;
  lb.innerHTML='<button class="x" type="button" aria-label="Chiudi">×</button><button class="pv" type="button" aria-label="Foto precedente">‹</button><img alt=""><button class="nx" type="button" aria-label="Foto successiva">›</button>';
  document.body.appendChild(lb);
  var img=lb.querySelector('img'), i=0, group=links;
  function show(n){ i=(n+group.length)%group.length; img.src=group[i].href; img.alt=group[i].querySelector('img').alt; }
  function close(){ lb.hidden=true; document.body.style.overflow=''; }
  links.forEach(function(a){ a.addEventListener('click',function(e){ e.preventDefault(); var g=a.closest('.pg,[data-gal]'); group=g?[].slice.call(g.querySelectorAll('a.foto')):[a]; show(group.indexOf(a)); lb.hidden=false; document.body.style.overflow='hidden'; }); });
  lb.querySelector('.x').addEventListener('click',close);
  lb.querySelector('.pv').addEventListener('click',function(e){e.stopPropagation();show(i-1);});
  lb.querySelector('.nx').addEventListener('click',function(e){e.stopPropagation();show(i+1);});
  lb.addEventListener('click',function(e){ if(e.target===lb) close(); });
  document.addEventListener('keydown',function(e){ if(lb.hidden) return; if(e.key==='Escape') close(); if(e.key==='ArrowLeft') show(i-1); if(e.key==='ArrowRight') show(i+1); });
})();

