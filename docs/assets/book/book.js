(() => {
  'use strict';
  const search = document.querySelector('.site-search');
  const input = document.querySelector('#book-query');
  const results = document.querySelector('.search-results');
  const status = document.querySelector('.search-status');
  const normalize = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const index = (window.courseSearchIndex || []).map(([title,chapter,url,extract])=>({
    title, chapter, url, keywords:[title,chapter,extract].map(normalize)
  }));
  function find() {
    results.replaceChildren();
    const query = normalize(input.value.trim());
    if (!query) {status.textContent = 'Enter a topic or method.';return;}
    const words = query.split(/\s+/);
    const matches = index.map(row => {
      const [name, parent, excerpt] = row.keywords;
      let score = name.includes(query) ? 15 : 0;
      for (const word of words) {
        if (name.includes(word)) score += 6;
        else if (parent.includes(word)) score += 3;
        else if (excerpt.includes(word)) score += 1;
        else return {row,score:0};
      }
      if (!row.url.includes('#')) score += 2;
      return {row,score};
    }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score);
    const visible = matches.slice(0,12);
    status.textContent = !matches.length ? 'No matching sections. Try another term.' :
      (matches.length>visible.length ? 'First '+visible.length+' of '+matches.length+' results' : matches.length+' result'+(matches.length===1?'':'s'));
    for (const {row} of visible) {
      const item=document.createElement('li'),link=document.createElement('a');
      const title=document.createElement('strong'), location=document.createElement('small');
      title.textContent=row.title;location.textContent=row.chapter;
      link.href=document.body.dataset.root+row.url;link.append(title,location);item.append(link);results.append(item);
    }
  }
  input.addEventListener('input',find);
  search.addEventListener('toggle',()=>{if(search.open)input.focus();});
  document.addEventListener('keydown',event=>{
    if (event.key==='Escape' && search.open) {search.open=false;search.querySelector('summary').focus();}
    if (event.key==='/' && !event.ctrlKey && !event.altKey && !event.metaKey && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) {event.preventDefault();search.open=true;input.focus();}
  });
  document.addEventListener('click',event=>{if(!search.contains(event.target))search.open=false;});
  results.addEventListener('click',()=>{search.open=false;});
  const links=Array.from(document.querySelectorAll('.right-rail a'));
  const targets=links.map(a=>document.getElementById(decodeURIComponent(a.hash.slice(1))));
  if (links.length) {
    let scheduled=false;
    const mark=()=>{
      scheduled=false;let active=0;
      targets.forEach((el,i)=>{if(el&&el.getBoundingClientRect().top<130)active=i;});
      links.forEach((a,i)=>{if(i===active)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');});
    };
    window.addEventListener('scroll',()=>{if(!scheduled){scheduled=true;requestAnimationFrame(mark);}},{passive:true});mark();
  }
  document.querySelector('.mobile-sections')?.addEventListener('click',event=>{
    if(event.target.closest('a'))event.currentTarget.open=false;
  });
  for(const table of document.querySelectorAll('.reading table')){
    if (table.parentElement.matches('.table-scroll,.table-wrap,[role=region]'))continue;
    const wrap=document.createElement('div');wrap.className='table-scroll';
    table.before(wrap);wrap.append(table);
  }
})();
