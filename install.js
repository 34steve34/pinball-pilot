(() => {
  if (!['https:', 'http:'].includes(location.protocol)) return;
  const button=document.querySelector('[data-install]');
  const help=document.querySelector('[data-help]');
  const appMode=matchMedia('(display-mode: standalone)');
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  let promptEvent,installed=false;
  function refresh(){
    button.hidden=installed||appMode.matches||navigator.standalone===true||!window.isSecureContext||(!promptEvent&&!ios&&!/Android/.test(navigator.userAgent));
    if(button.hidden)help.hidden=true;
  }
  addEventListener('beforeinstallprompt',event=>{event.preventDefault();promptEvent=event;help.hidden=true;refresh();});
  addEventListener('appinstalled',()=>{installed=true;promptEvent=null;refresh();});
  appMode.addEventListener('change',refresh);
  button.addEventListener('click',async()=>{
    if(promptEvent){
      const event=promptEvent;promptEvent=null;
      try {await event.prompt();await event.userChoice;refresh();return;} catch {}
    }
    help.textContent=ios?'In Safari, tap Share, then Add to Home Screen.':'In Chrome, open the ⋮ menu, then Add to Home screen and Install.';
    help.hidden=!help.hidden;
  });
  refresh();
  if('serviceWorker' in navigator && window.isSecureContext){
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{console.warn('Offline play unavailable for this visit.');});
  }
})();
